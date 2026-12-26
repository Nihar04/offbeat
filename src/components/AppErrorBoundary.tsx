import { Component } from 'react'
import type { ReactNode } from 'react'

export default class AppErrorBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(this.state.failed)return <main className="app-recovery" role="alert">
      <h1>OFFBEAT couldn't continue.</h1>
      <p>Reload to return to the menu. Your previously saved progress is not deleted by this screen. Unsaved studio edits and live sets may be lost.</p>
      <button type="button" className="settings-button" onClick={()=>window.location.reload()}>Reload OFFBEAT</button>
    </main>
    return this.props.children
  }
}
