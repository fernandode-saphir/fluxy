

const Player = () => {

    // useEffect( () =>{

    // })
    
  return (
    <div className='w-full h-full flex-1 relative'>
        <video className='w-full h-full'>

            {/* placedor */}
            <div className='absolute inset-0 z-50 flex flex-col justify-center items-center'>
                <img src='/images/logo.pg' alt='chaine' />
                <h2 className='text-2xl'>Sélectionnez une chaine</h2>
            </div>

        </video>

          {/* Footer Stats  */}
    </div>
  )
}

export default Player