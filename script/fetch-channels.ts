import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';

// --- CONFIGURATION ---
// URL de la playlist source
const URL_API: string = "https://iptv-org.github.io/iptv/countries/us.m3u";

// Intervalle de mise à jour (24 heures en millisecondes)
const REFRESH_INTERVAL = 24 * 60 * 60 * 1000; 

// Nombre de vérifications simultanées (pour ne pas surcharger le réseau/CPU)
const CONCURRENCY_LIMIT = 20;

// Timeout pour chaque vérification de lien (en ms)
const CHECK_TIMEOUT = 6000;

// --- INTERFACES ---

// Structure d'une chaîne individuelle
interface Channel {
    id: string;
    name: string;
    url: string;
    logo: string;
    group: string;
}

// Structure du dictionnaire final (Groupes -> Liste de chaînes)
type CategorieChannels = Record<string, Channel[]>;


// --- FONCTIONS UTILITAIRES ---

/**
 * Extrait la valeur d'un attribut dans une ligne M3U (ex: tvg-logo="url")
 */
const getAttr = (line: string, key: string): string => {
    const regx = new RegExp(`${key}="([^"]*)"`);
    const match = line.match(regx);
    return match?.[1] ?? '';
};

/**
 * Vérifie si une chaîne est en ligne.
 * Utilise AbortSignal pour couper la requête si elle est trop longue.
 * Annule le téléchargement du body pour économiser la bande passante.
 */
const checkFlux = async (channel: Channel): Promise<boolean> => {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), CHECK_TIMEOUT);

        const response = await fetch(channel.url, {
            method: 'GET',
            signal: controller.signal,
            headers: {
                // On se fait passer pour VLC pour éviter certains blocages
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) VLC/3.0.18",
                'Accept': "*/*"
            }
        });

        clearTimeout(timeoutId);

        // Si la requête réussit, on coupe immédiatement le téléchargement du flux (vidéo)
        // car on voulait juste savoir si ça répondait (Status 200).
        if (response.body) {
            await response.body.cancel();
        }

        return response.ok; // Renvoie true si status est 200-299
    } catch (error) {
        return false; // Erreur réseau, timeout ou DNS
    }
};

// --- CŒUR DU PROGRAMME ---

/**
 * Traite les chaînes par paquets pour éviter de lancer 1000 requêtes en même temps.
 * Filtre les chaînes hors ligne et sauvegarde les résultats.
 */
const getAllFluxDone = async (allChannels: Channel[], batchSize: number = CONCURRENCY_LIMIT) => {
    console.log(`[${new Date().toISOString()}] Début de la vérification de ${allChannels.length} chaînes...`);

    let validChannels: Channel[] = [];

    // Boucle par paquets (batch)
    for (let i = 0; i < allChannels.length; i += batchSize) {
        // Découpage du tableau
        const chunk = allChannels.slice(i, i + batchSize);

        // Feedback visuel dans la console (écrasement de ligne)
        process.stdout.write(`\r[Info] Traitement : ${Math.min(i + batchSize, allChannels.length)} / ${allChannels.length}`);

        // Lancement des vérifications en parallèle pour ce paquet
        const results = await Promise.all(chunk.map(async (item) => {
            const isAlive = await checkFlux(item);
            return isAlive ? item : null;
        }));

        // Filtrage : on retire les nulls (chaînes mortes)
        const online = results.filter((item): item is Channel => item !== null);
        
        // Ajout au tableau principal
        validChannels.push(...online);
    }

    console.log(`\n[${new Date().toISOString()}] Vérification terminée.`);
    console.log(`✅ Chaînes valides : ${validChannels.length} / ${allChannels.length}`);

    // --- GROUPEMENT PAR CATÉGORIE ---
    // Transformation du tableau plat en objet { "News": [...], "Sport": [...] }
    const groupByCategory = validChannels.reduce<CategorieChannels>((acc, channel) => {
        // Si le groupe est vide, on le classe dans "Autres"
        const category = channel.group || "Autres";

        if (!acc[category]) {
            acc[category] = [];
        }

        acc[category].push(channel);
        return acc;
    }, {});

    // --- SAUVEGARDE SUR DISQUE ---
    try {
        console.log(`[Info] Sauvegarde des fichiers JSON...`);
        const libPath = path.join(process.cwd(), 'lib');
        if (!fs.existsSync(libPath)) {
            fs.mkdirSync(libPath, { recursive: true });
        }
        
        fs.writeFileSync(path.join(libPath, "channels.json"), JSON.stringify(validChannels, null, 2));
        // We don't necessarily need category.json if we compute it on the fly, but let's keep it just in case
        // fs.writeFileSync("category.json", JSON.stringify(groupByCategory, null, 2)); 
        console.log(`[Succès] Données mises à jour dans lib/channels.json`);
    } catch (err) {
        console.error(`[Erreur] Impossible d'écrire les fichiers JSON :`, err);
    }

    return validChannels;
};

/**
 * Fonction principale : Télécharge le M3U et lance le traitement.
 */
const getPlaylistM3U = async () => {
    try {
        console.log(`\n--- DÉMARRAGE DU CYCLE ---`);
        
        // 1) Télécharger le fichier M3U
        const response = await fetch(URL_API, { 
            method: "GET", 
            signal: AbortSignal.timeout(5000) 
        });

        if (!response.ok) {
            throw new Error(`Erreur HTTP ${response.status} lors du téléchargement`);
        }

        const data = await response.text();
        const lines = data.split(/\r?\n/);

        // 2) Vérification de l'en-tête standard M3U
        if (lines.length === 0 || !lines[0].trim().startsWith("#EXTM3U")) {
            throw new Error("Le fichier téléchargé n'est pas une playlist M3U valide.");
        }

        // 3) Parser les chaînes
        const allChannels: Channel[] = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();

            if (!line.startsWith("#EXTINF")) continue;

            // Extraction des métadonnées
            const name = line.split(',')?.pop()?.trim() ?? 'Inconnue';
            const logo = getAttr(line, "tvg-logo");
            const group = getAttr(line, "group-title");

            // Recherche de l'URL sur les lignes suivantes
            let url = '';
            for (let j = i + 1; j < lines.length; j++) {
                const nextline = (lines[j] ?? '').trim();
                
                // Si on trouve une URL (ligne qui ne commence pas par # et n'est pas vide)
                if (nextline && !nextline.startsWith("#")) {
                    url = nextline;
                    break;
                }
                // Si on tombe sur une nouvelle info #EXTINF, on arrête
                if (nextline.startsWith("#EXTINF")) break;
            }

            if (url) {
                const id = crypto.randomUUID();
                allChannels.push({ id, name, url, logo, group });
            }
        }

        // 4) Lancer la vérification
        await getAllFluxDone(allChannels);

    } catch (error) {
        const message = error instanceof Error ? error.message : "Erreur inconnue";
        console.error(`[Erreur Fatale] ${message}`);
    }
};

// --- LANCEMENT ---

console.log("🚀 Script de monitoring IPTV démarré.");
console.log(`Mode production. Actualisation toutes les ${REFRESH_INTERVAL / 3600000} heures.`);

// 1. Lancer immédiatement au démarrage
getPlaylistM3U();

// 2. Programmer la répétition
// Note : on passe la référence de la fonction (sans les parenthèses)
setInterval(getPlaylistM3U, REFRESH_INTERVAL);