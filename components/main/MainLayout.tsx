import React from 'react'
import Player from '../player/Player'
import Sidebar from '../Sidebar/SideBar'
const MainLayout = ({children}:{children: React.ReactNode}) => {
  return (
    <main className='flex-1 flex flex-col md:flex-row'>
       {children}
    </main>
  )
}

export default MainLayout