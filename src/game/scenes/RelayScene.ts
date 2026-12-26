import { reducedMotion } from '../../preferences/preferences'
import Phaser from 'phaser'
import type { WorldLocation } from './GenesisScene'
import { RELAY_WIDTH, RELAY_HEIGHT, RELAY_SPAWN, RELAY_FIXTURES, RELAY_STATIONS, RELAY_SIGNALS, RELAY_CONSOLE, RELAY_EXIT, nearestRelayStation } from '../systems/relayLayout'
import { RELAY_MISSION_ID } from '../systems/relayMission'
import { publishRelayPosition, resetTouchMovement, touchMovement, worldInput, worldControlsBlocked, canUseWorldKeyboard } from '../systems/worldEvents'
import { usePlayerStore } from '../../stores/playerStore'

interface Callbacks{onLocationChange:(location:WorldLocation|null)=>void;onInteract:(location:WorldLocation)=>void}
const hex=(color:number)=>'#'+color.toString(16).padStart(6,'0')

export default class RelayScene extends Phaser.Scene{
  private avatar!:Phaser.Physics.Arcade.Sprite
  private shadow!:Phaser.GameObjects.Ellipse
  private aliasLabel!:Phaser.GameObjects.Text
  private cursors!:Phaser.Types.Input.Keyboard.CursorKeys
  private keys!:Record<string,Phaser.Input.Keyboard.Key>
  private signalArt!:Phaser.GameObjects.Graphics
  private lastPosition=-100
  private signature=''
  private nearby:WorldLocation|null=null
  private alias:string
  private callbacks:Callbacks

  constructor(alias:string,callbacks:Callbacks){
    super('RelayScene')
    this.alias=alias;this.callbacks=callbacks
  }

  create(){
    this.physics.world.setBounds(24,24,RELAY_WIDTH-48,RELAY_HEIGHT-48)
    const g=this.add.graphics()
    g.fillStyle(0x101922).fillRect(0,0,RELAY_WIDTH,RELAY_HEIGHT)
    // Distinct original industrial yard: service lanes, rail paths, cable
    // channels and a central relay plaza, all drawn with the shared map geometry.
    g.lineStyle(1,0x30404a,.35)
    for(let x=0;x<=RELAY_WIDTH;x+=48)g.lineBetween(x,0,x,RELAY_HEIGHT)
    for(let y=0;y<=RELAY_HEIGHT;y+=48)g.lineBetween(0,y,RELAY_WIDTH,y)
    g.fillStyle(0x202d35).fillRect(680,0,240,RELAY_HEIGHT).fillRect(0,450,RELAY_WIDTH,180)
    g.lineStyle(3,0x47606c,.8).lineBetween(680,0,680,RELAY_HEIGHT).lineBetween(920,0,920,RELAY_HEIGHT)
    g.lineStyle(2,0x47606c,.8).lineBetween(0,450,RELAY_WIDTH,450).lineBetween(0,630,RELAY_WIDTH,630)
    for(let x=36;x<RELAY_WIDTH-32;x+=70){
      if(x<650||x>950)g.fillStyle(0x83a09d,.22).fillRect(x,540,32,4)
    }
    for(let y=45;y<RELAY_HEIGHT-40;y+=75){
      if(y<250||y>630)g.fillStyle(0x83a09d,.22).fillRect(798,y,4,30)
    }
    g.lineStyle(5,0x45616a,.8).strokeRect(24,24,RELAY_WIDTH-48,RELAY_HEIGHT-48)
    // Decorative rail ties; collision applies only to the fixture rectangles.
    for(const x of [70,1530]){
      g.lineStyle(3,0x77808b,.55).lineBetween(x-17,65,x-17,1035).lineBetween(x+17,65,x+17,1035)
      for(let y=80;y<1030;y+=34)g.lineStyle(5,0x38505f,.7).lineBetween(x-24,y,x+24,y)
    }
    g.fillStyle(0x15282c).fillCircle(800,535,145)
    g.lineStyle(3,0x38e2c0,.55).strokeCircle(800,535,145)
    g.lineStyle(2,0xffbd59,.4).strokeCircle(800,535,118)
    // Cables connect the signal platforms to the restored relay.
    for(const signal of RELAY_SIGNALS){
      g.lineStyle(4,signal.station.color,.24).lineBetween(signal.station.x,signal.station.y,RELAY_CONSOLE.x,RELAY_CONSOLE.y)
      g.fillStyle(signal.station.color,.045).fillCircle(signal.station.x,signal.station.y,78)
      g.lineStyle(2,signal.station.color,.25).strokeCircle(signal.station.x,signal.station.y,70)
    }
    const obstacles=this.physics.add.staticGroup()
    for(const {x,y,width:w,height:h,color,label,id} of RELAY_FIXTURES){
      g.fillStyle(0x070e15,.8).fillRoundedRect(x-w/2+9,y-h/2+12,w,h,12)
      g.fillStyle(0x1a2934).fillRoundedRect(x-w/2,y-h/2,w,h,12)
      g.lineStyle(3,color,.7).strokeRoundedRect(x-w/2,y-h/2,w,h,12)
      g.fillStyle(color,.07).fillRect(x-w/2+18,y-h/2+18,w-36,h-36)
      if(id==='relay-array'||id==='east-mast'){
        for(let k=0;k<3;k++){
          const cx=x+(k-1)*Math.min(95,w/4)
          g.fillStyle(0x09151e).fillCircle(cx,y-8,34)
          g.lineStyle(2,color,.8).strokeCircle(cx,y-8,34).strokeCircle(cx,y-8,22)
          g.fillStyle(color,.6).fillCircle(cx,y-8,6)
        }
        g.lineStyle(3,color,.6).lineBetween(x-w/2+28,y+35,x+w/2-28,y+35)
      }else{
        for(let k=0;k<5;k++){
          const left=x-w/2+25+k*(w-50)/5
          g.fillStyle(color,.18).fillRoundedRect(left,y-h/2+35,(w-50)/5-10,h-82,4)
          g.lineStyle(1,color,.3).strokeRect(left,y-h/2+35,(w-50)/5-10,h-82)
        }
      }
      this.add.text(x,y+h/2-18,label,{fontFamily:'monospace',fontSize:'16px',color:hex(color),backgroundColor:'#111922',padding:{x:6,y:4}}).setOrigin(.5)
      obstacles.add(this.add.rectangle(x,y,w,h,0,0))
    }
    this.add.text(800,29,'THE RELAY / DISTRICT 01',{fontFamily:'monospace',fontSize:'16px',color:'#38e2c0'}).setOrigin(.5)
    for(const s of RELAY_STATIONS){
      this.add.circle(s.x,s.y,24,s.color,.09).setStrokeStyle(2,s.color,.8)
      this.add.circle(s.x,s.y,6,s.color)
      this.add.text(s.x,s.y+43,s===RELAY_EXIT?'GENESIS GATE':s.name.toUpperCase(),{fontFamily:'monospace',fontSize:'13px',color:hex(s.color),backgroundColor:'#0c151d',padding:{x:5,y:3}}).setOrigin(.5)
    }
    this.signalArt=this.add.graphics().setDepth(3)
    this.shadow=this.add.ellipse(RELAY_SPAWN.x,RELAY_SPAWN.y+20,32,14,0,.5).setDepth(9)
    this.avatar=this.physics.add.sprite(RELAY_SPAWN.x,RELAY_SPAWN.y,'offbeat-player').setDepth(10)
    this.avatar.setCollideWorldBounds(true).setSize(24,20).setOffset(12,26)
    this.physics.add.collider(this.avatar,obstacles)
    this.aliasLabel=this.add.text(RELAY_SPAWN.x,RELAY_SPAWN.y-38,this.alias,{fontFamily:'monospace',fontSize:'12px',color:'#c6ff48',backgroundColor:'#09090e',padding:{x:6,y:4}}).setOrigin(.5).setDepth(11)
    this.cursors=this.input.keyboard!.createCursorKeys()
    this.keys=this.input.keyboard!.addKeys('W,A,S,D,E') as Record<string,Phaser.Input.Keyboard.Key>
    this.input.keyboard!.disableGlobalCapture()
    this.cameras.main.setBounds(0,0,RELAY_WIDTH,RELAY_HEIGHT)
    this.cameras.main.startFollow(this.avatar,true,.1,.1)
    this.input.keyboard!.on('keydown-E',this.interact)
    this.events.on(Phaser.Scenes.Events.WAKE,this.activate)
    this.events.on(Phaser.Scenes.Events.SLEEP,this.sleep)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.keyboard?.off('keydown-E',this.interact)
      this.events.off(Phaser.Scenes.Events.WAKE,this.activate)
      this.events.off(Phaser.Scenes.Events.SLEEP,this.sleep)
      resetTouchMovement()
    })
    this.activate()
  }

  private activate=()=>{
    this.avatar.setPosition(RELAY_SPAWN.x,RELAY_SPAWN.y).setVelocity(0)
    this.shadow.setPosition(this.avatar.x,this.avatar.y+20)
    this.aliasLabel.setPosition(this.avatar.x,this.avatar.y-38)
    this.lastPosition=-100;this.signature=''
    this.input.keyboard?.resetKeys()
    resetTouchMovement();this.nearby=null
    this.callbacks.onLocationChange(null)
    worldInput.transitioning=false
    publishRelayPosition(this.avatar.x,this.avatar.y,true)
    this.drawSignalState()
    if(!reducedMotion())this.cameras.main.fadeIn(300)
  }

  private sleep=()=>{
    this.avatar.setVelocity(0)
    this.input.keyboard?.resetKeys()
    resetTouchMovement();this.nearby=null
    this.callbacks.onLocationChange(null)
  }

  private interact=(event:KeyboardEvent)=>{
    if(event.repeat || event.ctrlKey || event.altKey || event.metaKey || !canUseWorldKeyboard(event.target) || worldControlsBlocked('relay'))return
    const station=nearestRelayStation(this.avatar.x,this.avatar.y)
    if(station)this.callbacks.onInteract(station)
  }

  private drawSignalState(){
    const player=usePlayerStore.getState().player
    const tuned=player?.relayMission?.tuned??[]
    const restored=player?.completedMissions.includes(RELAY_MISSION_ID)??false
    const key=tuned.join(',')+'|'+restored
    if(key===this.signature)return
    this.signature=key
    const g=this.signalArt;g.clear()
    for(const signal of RELAY_SIGNALS){
      const active=tuned.includes(signal.id),s=signal.station
      g.lineStyle(active?4:2,active?0xc6ff48:s.color,active ? .9 : .4).strokeCircle(s.x,s.y,33)
      if(active){
        g.fillStyle(0xc6ff48,.14).fillCircle(s.x,s.y,30)
        g.lineStyle(3,0xc6ff48,.7).lineBetween(s.x-7,s.y,s.x-2,s.y+6).lineBetween(s.x-2,s.y+6,s.x+10,s.y-6)
      }
    }
    g.lineStyle(restored?5:2,restored?0xc6ff48:0xffbd59,restored ? .9 : .5).strokeCircle(RELAY_CONSOLE.x,RELAY_CONSOLE.y,42)
    if(restored)g.fillStyle(0x38e2c0,.12).fillCircle(RELAY_CONSOLE.x,RELAY_CONSOLE.y,110)
  }

  update(time:number){
    this.drawSignalState()
    const camera=this.cameras.main
    const zoom=Math.max(.68,Math.min(1,camera.width/1200,camera.height/850))
    if(Math.abs(camera.zoom-zoom)>.001)camera.setZoom(zoom)
    if(worldControlsBlocked('relay')){this.avatar.setVelocity(0);return}
    const keyboardAllowed=canUseWorldKeyboard()
    const x=Number((keyboardAllowed&&(this.cursors.right.isDown||this.keys.D.isDown))||touchMovement.right)-Number((keyboardAllowed&&(this.cursors.left.isDown||this.keys.A.isDown))||touchMovement.left)
    const y=Number((keyboardAllowed&&(this.cursors.down.isDown||this.keys.S.isDown))||touchMovement.down)-Number((keyboardAllowed&&(this.cursors.up.isDown||this.keys.W.isDown))||touchMovement.up)
    const direction=new Phaser.Math.Vector2(x,y).normalize().scale(245)
    this.avatar.setVelocity(direction.x,direction.y)
    if(x)this.avatar.setFlipX(x<0)
    this.shadow.setPosition(this.avatar.x,this.avatar.y+20)
    this.aliasLabel.setPosition(this.avatar.x,this.avatar.y-38)
    if(time-this.lastPosition>80){this.lastPosition=time;publishRelayPosition(this.avatar.x,this.avatar.y)}
    const nearest=nearestRelayStation(this.avatar.x,this.avatar.y)
    if(nearest?.id!==this.nearby?.id){this.nearby=nearest;this.callbacks.onLocationChange(nearest)}
  }
}
