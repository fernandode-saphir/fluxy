'use client';

import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Channel } from '@/types';
import { Play, Pause, Volume2, VolumeX, Maximize, AlertCircle, Captions, Settings, Music, SkipBack, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';
// Use type import for SSR safety
// import type { MediaPlayerClass } from 'dashjs';

interface PlayerCardProps {
  channel: Channel | null;
  onNext?: () => void;
  onPrev?: () => void;
}

interface SubtitleTrack {
    id: number;
    name: string;
    lang?: string;
}

interface AudioTrack {
    id: number;
    name: string;
    lang?: string;
}

interface VideoQuality {
    id: number; // -1 for auto
    height: number;
    bitrate: number;
}

export default function PlayerCard({ channel, onNext, onPrev }: PlayerCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hlsInstance, setHlsInstance] = useState<Hls | null>(null);
  const [dashInstance, setDashInstance] = useState<any | null>(null);
  const [showControls, setShowControls] = useState(true);
  const controlTimeoutRef = useRef<NodeJS.Timeout>(null);

  // Subtitles State
  const [subtitles, setSubtitles] = useState<SubtitleTrack[]>([]);
  const [currentSubtitle, setCurrentSubtitle] = useState<number>(-1); // -1 = disabled
  const [showSubtitleMenu, setShowSubtitleMenu] = useState(false);

  // Audio State
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState<number>(-1);
  const [showAudioMenu, setShowAudioMenu] = useState(false);

  // Quality State
  const [qualities, setQualities] = useState<VideoQuality[]>([]);
  const [currentQuality, setCurrentQuality] = useState<number>(-1); // -1 = Auto
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  // Refs for cleanup
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<any | null>(null);

  useEffect(() => {
    if (!channel || !videoRef.current) return;

    setError(null);
    setIsPlaying(true);
    setSubtitles([]);
    setCurrentSubtitle(-1);
    setAudioTracks([]); // Reset audio tracks
    setQualities([]); // Reset qualities

    const video = videoRef.current;
    const src = channel.url;

    // Cleanup function definition to reuse
    const cleanup = () => {
        if (hlsRef.current) {
            hlsRef.current.destroy();
            hlsRef.current = null;
            setHlsInstance(null);
        }
        if (dashRef.current) {
            dashRef.current.reset();
            dashRef.current = null;
            setDashInstance(null);
        }
    };

    // Cleanup previous instances immediately before creating new ones
    cleanup();

    if (src.endsWith('.m3u8')) {
        // ... (HLS logic remains same)
        if (Hls.isSupported()) {
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                capLevelToPlayerSize: true,
                autoStartLoad: true,
            });

            // Store in ref immediately
            hlsRef.current = hls;

            hls.loadSource(src);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
                const levels = data.levels.map((level, index) => ({
                    id: index,
                    height: level.height,
                    bitrate: level.bitrate
                })).sort((a, b) => b.height - a.height); // Sort by quality desc
                setQualities(levels);
                
                video.play().catch(e => {
                    if (e.name === 'AbortError') return; 
                    console.log('Autoplay prevented:', e);
                    setIsPlaying(false);
                });
            });

            hls.on(Hls.Events.AUDIO_TRACK_LOADED, () => {
                const audio = hls.audioTracks.map((track, index) => ({
                    id: index,
                    name: track.name || track.lang || `Audio ${index + 1}`,
                    lang: track.lang
                }));
                setAudioTracks(audio);
                setCurrentAudioTrack(hls.audioTrack);
            });

            hls.on(Hls.Events.SUBTITLE_TRACK_LOADED, () => {
                // ... (Subtitle logic)
                const tracks = hls.subtitleTracks.map((track, index) => ({
                    id: index,
                    name: track.name || track.lang || `Track ${index + 1}`,
                    lang: track.lang
                }));
                setSubtitles(tracks);
            });
             
            hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
                 const tracks = hls.subtitleTracks.map((track, index) => ({
                    id: index,
                    name: track.name || track.lang || `Track ${index + 1}`,
                    lang: track.lang
                }));
                setSubtitles(tracks);
            });

            hls.on(Hls.Events.ERROR, (event, data) => {
                // ... (keep Error logic)
                if (data.fatal) {
                    switch (data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR:
                            console.log('Network error, recovering...');
                            hls.startLoad();
                            break;
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            console.log('Media error, recovering...');
                            hls.recoverMediaError();
                            break;
                        default:
                            setError('Erreur critique de lecture du flux.');
                            hls.destroy();
                            break;
                    }
                }
            });

            setHlsInstance(hls);
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = src;
            video.play().catch(e => {
                if (e.name === 'AbortError') return;
                setIsPlaying(false);
            });
        } else {
            setError('Votre navigateur ne supporte pas HLS.');
        }
    } else if (src.endsWith('.mpd')) {
        // DASH Implementation
        (async () => {
            try {
                // Dynamic import to avoid SSR "window is not defined" error
                const dashjsModule = await import('dashjs');
                const dashjs = dashjsModule.default || dashjsModule;
                
                // Cleanup again just in case async took too long and we switched channel? 
                // Checks if we are still on the same channel/video logic would be complex, 
                // but checking if video source matches might be enough or if we just rely on ref being null?
                // For now, assume sequential.
                
                const player = dashjs.MediaPlayer().create();
                
                // Store in ref
                dashRef.current = player;
                
                player.initialize(video, src, true);
                
                player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
                    // Audio Tracks
                    const audio = player.getTracksFor('audio').map((track: any, index: number) => ({
                        id: index,
                        name: track.lang || track.labels?.[0]?.text || `Audio ${index + 1}`,
                        lang: track.lang
                    }));
                    setAudioTracks(audio);
                    
                    // Video Qualities
                    const bitrates = player.getBitrateInfoListFor('video').map((bitrate: any, index: number) => ({
                        id: index,
                        height: bitrate.height,
                        bitrate: bitrate.bitrate
                    })).sort((a: any, b: any) => b.height - a.height);
                    setQualities(bitrates);
                });

                // Basic error handling
                player.on(dashjs.MediaPlayer.events.ERROR, (e: any) => {
                    console.error("DASH Error:", e);
                    if (e.error === 'capability' && e.event === 'mediasource') {
                         setError("Votre navigateur ne supporte pas MSE (requis pour DASH).");
                    }
                });

                // Auto-play is handled by initialize(..., true) but strictly:
                player.setAutoPlay(true);
                
                setDashInstance(player);
            } catch (e) {
                console.error("DASH Setup Error:", e);
                setError("Erreur lors de l'initialisation DASH.");
            }
        })();
    } else {
        // ... (MP4 logic)
        video.src = src;
        video.play().catch(e => {
            if (e.name === 'AbortError') return;
            console.error("Playback failed", e);
            setIsPlaying(false);
            if (e.name === 'NotSupportedError') {
                 setError("Format vidéo non supporté.");
            }
        });
    }

    return () => {
        cleanup();
    };
  }, [channel?.id]);


  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const toggleFullscreen = () => {
    if (containerRef.current) {
      if (!document.fullscreenElement) {
        containerRef.current.requestFullscreen();
      } else {
        document.exitFullscreen();
      }
    }
  };

  const changeAudioTrack = (trackId: number) => {
      setCurrentAudioTrack(trackId);
      if (hlsInstance) {
          hlsInstance.audioTrack = trackId;
      } else if (dashInstance) {
          const tracks = dashInstance.getTracksFor('audio');
          if (tracks[trackId]) {
              dashInstance.setCurrentTrack(tracks[trackId]);
          }
      }
      setShowAudioMenu(false);
  };

  const changeQuality = (qualityId: number) => {
      setCurrentQuality(qualityId); // -1 for Auto
      
      if (hlsInstance) {
          hlsInstance.currentLevel = qualityId; // -1 handles auto in hls.js
      } else if (dashInstance) {
          if (qualityId === -1) {
              dashInstance.updateSettings({
                  streaming: { abr: { autoSwitchBitrate: { video: true } } }
              });
          } else {
              dashInstance.updateSettings({
                  streaming: { abr: { autoSwitchBitrate: { video: false } } }
              });
              dashInstance.setQualityFor('video', qualityId);
          }
      }
      setShowQualityMenu(false);
  };

  const changeSubtitle = (trackId: number) => {
      setCurrentSubtitle(trackId);
      if (hlsInstance) {
          hlsInstance.subtitleTrack = trackId;
      }
      setShowSubtitleMenu(false);
  };

  // Auto-hide controls
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlTimeoutRef.current) clearTimeout(controlTimeoutRef.current);
    
    // @ts-ignore
    controlTimeoutRef.current = setTimeout(() => {
        if (isPlaying) {
             setShowControls(false);
             setShowSubtitleMenu(false);
        }
    }, 3000);
  };

  if (!channel) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-neutral-900 border border-neutral-800">
        <p className="text-neutral-500">Sélectionnez une chaîne pour démarrer</p>
      </div>
    );
  }

  return (
    <div 
        ref={containerRef}
        className="group relative flex h-full w-full flex-col overflow-hidden rounded-xl bg-black border border-neutral-800 shadow-2xl"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        id="player"
        className="h-full w-full object-contain"
        poster={channel.logo || undefined} // Use logo as poster initially, safe guard against empty string
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={(e) => {
            console.error("Video error:", e);
            // @ts-ignore
            const mediaError = e.currentTarget?.error;
            if (mediaError) {
                console.error("MediaError Code:", mediaError.code, "Message:", mediaError.message);
            }
            
            setError("Impossible de lire la vidéo. Format non supporté ou source inaccessible.");
            setIsPlaying(false);
        }}
        crossOrigin="anonymous" // Helpful for subtitles/cors
      />

      {/* Error Overlay */}
      {error && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm">
          <AlertCircle className="mb-2 h-10 w-10 text-red-500" />
          <p className="text-red-400 font-medium mb-4">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-lg text-sm text-white transition"
          >
            Recharger
          </button>
        </div>
      )}

      {/* Controls Overlay */}
      <div className={cn(
          "absolute inset-0 z-10 flex flex-col justify-end bg-linear-to-t from-black/90 via-transparent to-transparent transition-opacity duration-300 pointer-events-none",
          showControls || showSubtitleMenu ? "opacity-100" : "opacity-0"
      )}>
        {/* Top Bar (Info) */}
        <div className="absolute top-0 left-0 right-0 p-6 flex items-start justify-between pointer-events-auto">
             <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-white/10 p-1 backdrop-blur-md">
                    <img src={channel.logo} alt={channel.name} className="h-full w-full object-contain" />
                </div>
                <div>
                   <h2 className="text-lg font-bold text-white leading-tight">{channel.name}</h2>
                   <span className="text-xs font-medium text-primary bg-primary/20 px-2 py-0.5 rounded-full">
                     {channel.group}
                   </span>
                </div>
             </div>
             
             <div className="flex items-center gap-2">
                 <div className="flex items-center gap-1.5 bg-red-600/90 text-white text-xs font-bold px-2 py-1 rounded">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                    LIVE
                 </div>
             </div>
        </div>

        {/* Bottom Bar (Controls) */}
        <div className="p-6 pointer-events-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    {/* Prev Button */}
                     <button 
                        onClick={onPrev}
                        className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white transition transform active:scale-90"
                        title="Chaîne précédente"
                    >
                        <SkipBack className="h-5 w-5 fill-current" />
                    </button>

                    <button 
                        onClick={togglePlay}
                        className="p-3 rounded-full bg-white/10 hover:bg-primary hover:text-black text-white backdrop-blur-sm transition-all duration-200 transform hover:scale-105"
                    >
                        {isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="h-6 w-6 fill-current" />}
                    </button>

                    {/* Next Button */}
                     <button 
                        onClick={onNext}
                        className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white transition transform active:scale-90"
                        title="Chaîne suivante"
                    >
                        <SkipForward className="h-5 w-5 fill-current" />
                    </button>

                    <div className="flex items-center group/volume">
                         <button 
                            onClick={toggleMute}
                            className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white transition"
                        >
                            {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                        </button>
                        
                        {/* Volume Slider */}
                         <div className="w-0 overflow-hidden group-hover/volume:w-24 px-0 group-hover/volume:px-2 transition-all duration-300 ease-in-out">
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.05"
                                defaultValue="1"
                                className="w-full h-1 bg-white/30 rounded-lg appearance-none cursor-pointer accent-primary"
                                onChange={(e) => {
                                    if (videoRef.current) {
                                        videoRef.current.volume = parseFloat(e.target.value);
                                        if (videoRef.current.volume > 0 && isMuted) {
                                            videoRef.current.muted = false;
                                            setIsMuted(false);
                                        }
                                    }
                                }}
                            />
                         </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {/* Audio Button */}
                    {audioTracks.length > 1 && (
                        <div className="relative">
                            <button 
                                onClick={() => {
                                    setShowAudioMenu(!showAudioMenu);
                                    setShowSubtitleMenu(false);
                                    setShowQualityMenu(false);
                                }}
                                className={cn(
                                    "p-2 rounded-full hover:bg-white/10 transition",
                                    showAudioMenu ? "text-primary" : "text-neutral-300 hover:text-white"
                                )}
                            >
                                <Music className="h-5 w-5" />
                            </button>

                            {/* Audio Menu */}
                            {showAudioMenu && (
                                <div className="absolute bottom-full right-0 mb-2 w-48 overflow-hidden rounded-lg bg-black/90 border border-neutral-800 backdrop-blur-md shadow-xl z-50">
                                    <div className="p-1 max-h-48 overflow-y-auto">
                                        {audioTracks.map(track => (
                                            <button
                                                key={track.id}
                                                onClick={() => changeAudioTrack(track.id)}
                                                className={cn(
                                                    "w-full px-3 py-2 text-left text-sm rounded-md transition",
                                                    currentAudioTrack === track.id ? "bg-white/20 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-neutral-200"
                                                )}
                                            >
                                                {track.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Subtitle Button */}
                    {subtitles.length > 0 && (
                        <div className="relative">
                            <button 
                                onClick={() => {
                                    setShowSubtitleMenu(!showSubtitleMenu);
                                    setShowAudioMenu(false);
                                    setShowQualityMenu(false);
                                }}
                                className={cn(
                                    "p-2 rounded-full hover:bg-white/10 transition",
                                    currentSubtitle !== -1 ? "text-primary" : "text-neutral-300 hover:text-white"
                                )}
                            >
                                <Captions className="h-5 w-5" />
                            </button>

                            {/* Subtitle Menu */}
                            {showSubtitleMenu && (
                                <div className="absolute bottom-full right-0 mb-2 w-48 overflow-hidden rounded-lg bg-black/90 border border-neutral-800 backdrop-blur-md shadow-xl z-50">
                                    <div className="p-1 max-h-48 overflow-y-auto">
                                        <button
                                            onClick={() => changeSubtitle(-1)}
                                            className={cn(
                                                "w-full px-3 py-2 text-left text-sm rounded-md transition",
                                                currentSubtitle === -1 ? "bg-white/20 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-neutral-200"
                                            )}
                                        >
                                            Désactivé
                                        </button>
                                        {subtitles.map(track => (
                                            <button
                                                key={track.id}
                                                onClick={() => changeSubtitle(track.id)}
                                                className={cn(
                                                    "w-full px-3 py-2 text-left text-sm rounded-md transition",
                                                    currentSubtitle === track.id ? "bg-white/20 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-neutral-200"
                                                )}
                                            >
                                                {track.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Quality Button */}
                    {qualities.length > 0 && (
                        <div className="relative">
                            <button 
                                onClick={() => {
                                    setShowQualityMenu(!showQualityMenu);
                                    setShowAudioMenu(false);
                                    setShowSubtitleMenu(false);
                                }}
                                className={cn(
                                    "p-2 rounded-full hover:bg-white/10 transition",
                                    showQualityMenu ? "text-primary" : "text-neutral-300 hover:text-white"
                                )}
                            >
                                <Settings className="h-5 w-5" />
                            </button>

                            {/* Quality Menu */}
                            {showQualityMenu && (
                                <div className="absolute bottom-full right-0 mb-2 w-48 overflow-hidden rounded-lg bg-black/90 border border-neutral-800 backdrop-blur-md shadow-xl z-50">
                                    <div className="p-1 max-h-48 overflow-y-auto">
                                        <button
                                            onClick={() => changeQuality(-1)}
                                            className={cn(
                                                "w-full px-3 py-2 text-left text-sm rounded-md transition",
                                                currentQuality === -1 ? "bg-white/20 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-neutral-200"
                                            )}
                                        >
                                            Auto
                                        </button>
                                        {qualities.map(q => (
                                            <button
                                                key={q.id}
                                                onClick={() => changeQuality(q.id)}
                                                className={cn(
                                                    "w-full px-3 py-2 text-left text-sm rounded-md transition",
                                                    currentQuality === q.id ? "bg-white/20 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-neutral-200"
                                                )}
                                            >
                                                {q.height}p <span className="text-xs opacity-50 ml-1">({Math.round(q.bitrate / 1000)}k)</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <button 
                        onClick={toggleFullscreen}
                        className="p-2 rounded-full hover:bg-white/10 text-neutral-300 hover:text-white transition"
                    >
                        <Maximize className="h-5 w-5" />
                    </button>
                </div>
            </div>
        </div>
      </div>
      
      {/* Click-to-pause layer (Desktop) */}
      <div 
         className="absolute inset-0 z-0 pointer-events-auto"
         onClick={() => !showSubtitleMenu && !showAudioMenu && !showQualityMenu && togglePlay()}
      ></div>
    </div>
  );
}
