import { getPreferences, reducedMotion } from '../../preferences/preferences'
import Phaser from 'phaser'
import { sampleEngine } from '../../audio/sampleEngine'
import { clubTransport } from '../../audio/clubTransport'
import { ClubCrowdModel } from '../systems/clubCrowd'
import type { CrowdSnapshot } from '../systems/clubCrowd'
import { publishCrowdSnapshot, resetCrowdFeed } from '../systems/clubCrowdFeed'
import { isRatingActive, observeRating, resetRating } from '../systems/clubRatingSession'
import { readStudioSignal } from '../../audio/studioSignal'
import type { WorldLocation } from './GenesisScene'
import { CLUB_WIDTH, CLUB_HEIGHT, CLUB_SPAWN, CLUB_FLOOR, CLUB_FIXTURES, CLUB_STATIONS, CLUB_INTERACTION_RADIUS } from '../systems/clubLayout'
import { publishClubPosition, resetTouchMovement, touchMovement, worldInput, worldControlsBlocked, canUseWorldKeyboard } from '../systems/worldEvents'

interface ClubCallbacks {
  onLocationChange: (location: WorldLocation | null) => void
  onInteract: (location: WorldLocation) => void
}

const hex = (color:number) => '#' + color.toString(16).padStart(6,'0')

export default class ClubScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private shadow!: Phaser.GameObjects.Ellipse
  private label!: Phaser.GameObjects.Text
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private keys!: Record<string,Phaser.Input.Keyboard.Key>
  private floorGlow!: Phaser.GameObjects.Graphics
  private audienceArt!: Phaser.GameObjects.Graphics
  private crowd = new ClubCrowdModel()
  private lastCrowdTime = -1
  private lastBroadcast = -100
  private lastCrowdDraw=-100
  private floorDrawn=false
  private nearby: WorldLocation | null = null
  private samples = new Uint8Array(512)
  private level = 0
  private lastLight = -100
  private lastPosition = -100
  private alias: string
  private callbacks: ClubCallbacks

  constructor(alias:string, callbacks:ClubCallbacks) {
    super('ClubScene')
    this.alias = alias
    this.callbacks = callbacks
  }

  create() {
    this.physics.world.setBounds(24,24,CLUB_WIDTH-48,CLUB_HEIGHT-48)
    const g = this.add.graphics()
    g.fillStyle(0x111019).fillRect(0,0,CLUB_WIDTH,CLUB_HEIGHT)
    g.lineStyle(1,0x272335,.8)
    for(let x=24;x<CLUB_WIDTH-24;x+=40) g.lineBetween(x,24,x,CLUB_HEIGHT-24)
    for(let y=24;y<CLUB_HEIGHT-24;y+=40) g.lineBetween(24,y,CLUB_WIDTH-24,y)
    g.lineStyle(8,0x393342).strokeRect(20,20,CLUB_WIDTH-40,CLUB_HEIGHT-40)
    g.lineStyle(3,0xff4f9a,.8).lineBetween(40,33,CLUB_WIDTH-40,33)
    g.fillStyle(0x201629).fillRoundedRect(220,50,660,175,14)
    g.lineStyle(2,0xff4f9a,.4).strokeRoundedRect(220,50,660,175,14)
    this.add.text(550,52,'THE UNDERGROUND', {fontFamily:'monospace',fontSize:'18px',fontStyle:'bold',color:'#ff8cbf'}).setOrigin(.5)
    const f = CLUB_FLOOR
    g.fillStyle(0x151326).fillRoundedRect(f.x,f.y,f.width,f.height,16)
    g.lineStyle(3,0x9875ff,.65).strokeRoundedRect(f.x,f.y,f.width,f.height,16)
    for(let row=0;row<5;row++) for(let col=0;col<10;col++) {
      const color=(row+col)%2===0?0x9875ff:0x48d8ff
      g.fillStyle(color,.075).fillRoundedRect(f.x+12+col*56,f.y+12+row*56,52,52,5)
      g.lineStyle(1,color,.18).strokeRoundedRect(f.x+12+col*56,f.y+12+row*56,52,52,5)
    }
    this.add.text(550,318,'DANCE FLOOR',{fontFamily:'monospace',fontSize:'14px',color:'#a99ad8'}).setOrigin(.5)
    g.fillStyle(0x09090e).fillRoundedRect(465,751,170,22,4)
    g.lineStyle(2,0xc6ff48).strokeRoundedRect(465,751,170,22,4)
    this.add.text(550,762,'GENESIS / EXIT',{fontFamily:'monospace',fontSize:'12px',color:'#c6ff48'}).setOrigin(.5)
    const obstacles=this.physics.add.staticGroup()
    for(const item of CLUB_FIXTURES) {
      const {x,y,width:w,height:h,color,id,label}=item
      g.fillStyle(0x050509,.7).fillRoundedRect(x-w/2+5,y-h/2+8,w,h,9)
      g.fillStyle(0x24202f).fillRoundedRect(x-w/2,y-h/2,w,h,9)
      g.lineStyle(2,color,.7).strokeRoundedRect(x-w/2,y-h/2,w,h,9)
      if(id==='deck'){
        for(const dx of [-95,95]){
          g.fillStyle(0x0b0b13).fillCircle(x+dx,y-10,39)
          g.lineStyle(2,color,.8).strokeCircle(x+dx,y-10,39).strokeCircle(x+dx,y-10,25)
          g.fillStyle(color,.8).fillCircle(x+dx,y-10,7)
        }
        for(let i=0;i<5;i++){
          g.fillStyle(0x0a0a10).fillRect(x-31+i*13,y-42,5,66)
          g.fillStyle(i%2?0x48d8ff:color).fillRect(x-34+i*13,y-25+(i%3)*15,11,7)
        }
      }else if(id.startsWith('speaker')){
        for(const dy of [-30,26]){
          g.fillStyle(0x0c0b13).fillCircle(x,y+dy,24)
          g.lineStyle(2,color,.7).strokeCircle(x,y+dy,24)
          g.fillStyle(color,.4).fillCircle(x,y+dy,9)
        }
      }else if(id.startsWith('lounge')){
        for(let i=0;i<3;i++)g.fillStyle(color,.18).fillRoundedRect(x-w/2+13,y-h/2+12+i*49,w-26,44,7)
      }else{
        for(let i=0;i<6;i++)g.fillStyle(color,.45+(i%2)*.3).fillRoundedRect(x-70+i*24,y-17,16,9,2)
      }
      this.add.text(x,y+h/2-12,label,{fontFamily:'monospace',fontSize:'12px',color:hex(color)}).setOrigin(.5)
      obstacles.add(this.add.rectangle(x,y,w,h,0,0))
    }
    for(const station of CLUB_STATIONS){
      this.add.circle(station.x,station.y,18,station.color,.12).setStrokeStyle(2,station.color,.9)
      this.add.circle(station.x,station.y,5,station.color)
    }
    this.floorGlow=this.add.graphics().setDepth(3)
    this.audienceArt=this.add.graphics().setDepth(5)
    this.shadow=this.add.ellipse(CLUB_SPAWN.x,CLUB_SPAWN.y+20,32,14,0,.5).setDepth(9)
    this.player=this.physics.add.sprite(CLUB_SPAWN.x,CLUB_SPAWN.y,'offbeat-player').setDepth(10)
    this.player.setCollideWorldBounds(true).setSize(24,20).setOffset(12,26)
    this.physics.add.collider(this.player,obstacles)
    this.label=this.add.text(CLUB_SPAWN.x,CLUB_SPAWN.y-38,this.alias,{
      fontFamily:'monospace',fontSize:'12px',color:'#c6ff48',backgroundColor:'#09090e',padding:{x:6,y:4},
    }).setOrigin(.5).setDepth(11)
    this.cursors=this.input.keyboard!.createCursorKeys()
    this.keys=this.input.keyboard!.addKeys('W,A,S,D,E') as Record<string,Phaser.Input.Keyboard.Key>
    this.input.keyboard!.disableGlobalCapture()
    this.cameras.main.setBounds(0,0,CLUB_WIDTH,CLUB_HEIGHT)
    this.cameras.main.startFollow(this.player,true,.12,.12)
    this.input.keyboard!.on('keydown-E',this.interact)
    this.events.on(Phaser.Scenes.Events.WAKE,this.activate)
    this.events.on(Phaser.Scenes.Events.SLEEP,this.sleep)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.keyboard?.off('keydown-E',this.interact)
      this.events.off(Phaser.Scenes.Events.WAKE,this.activate)
      this.events.off(Phaser.Scenes.Events.SLEEP,this.sleep)
      this.crowd.reset()
      resetCrowdFeed()
      resetRating()
      resetTouchMovement()
    })
    this.activate()
  }

  private activate=()=>{
    this.level=0;this.lastLight=-100;this.lastPosition=-100
    this.floorGlow.clear()
    this.lastCrowdTime=-1
    this.lastCrowdDraw=-100
    this.floorDrawn=false
    this.lastBroadcast=-100
    const crowd=this.crowd.reset()
    resetRating()
    this.drawCrowd(crowd)
    publishCrowdSnapshot(crowd)
    this.player.setPosition(CLUB_SPAWN.x,CLUB_SPAWN.y).setVelocity(0)
    this.shadow.setPosition(this.player.x,this.player.y+20)
    this.label.setPosition(this.player.x,this.player.y-38)
    this.input.keyboard?.resetKeys()
    resetTouchMovement()
    this.nearby=null
    this.callbacks.onLocationChange(null)
    worldInput.transitioning=false
    publishClubPosition(this.player.x,this.player.y,true)
    if(!reducedMotion())this.cameras.main.fadeIn(300)
  }

  private sleep=()=>{
    this.level=0
    this.floorGlow.clear()
    this.audienceArt.clear()
    this.crowd.reset()
    this.lastCrowdTime=-1
    resetCrowdFeed()
    resetRating()
    this.player.setVelocity(0)
    this.input.keyboard?.resetKeys()
    resetTouchMovement()
    this.nearby=null
    this.callbacks.onLocationChange(null)
  }

  private interact=(event:KeyboardEvent)=>{
    if(event.repeat || event.ctrlKey || event.altKey || event.metaKey || !canUseWorldKeyboard(event.target) || worldControlsBlocked('club'))return
    if(this.nearby)this.callbacks.onInteract(this.nearby)
  }

  private drawCrowd(frame:CrowdSnapshot){
    const g=this.audienceArt
    g.clear()
    for(const member of frame.members){
      const x=member.x,y=member.y-member.lift
      const handY=y+5-member.arm*22
      // Original top-down character art. Shoes, jacket, hair, hands and
      // beat accents share the visual language of the existing player.
      g.fillStyle(0x050509,.48).fillEllipse(member.x,member.y+16,27,12)
      if(member.intensity>.1){
        g.fillStyle(member.color,.09+member.intensity*.10).fillCircle(x,y+4,17+member.intensity*7)
      }
      g.fillStyle(0x141423).fillRoundedRect(x-8,y+6,7,13,2).fillRoundedRect(x+1,y+6,7,13,2)
      g.lineStyle(4,member.color,.9).lineBetween(x-9,y+2,x-16,handY).lineBetween(x+9,y+2,x+16,handY)
      g.fillStyle(member.skin).fillCircle(x-16,handY,3).fillCircle(x+16,handY,3)
      g.fillStyle(0x262234).fillRoundedRect(x-11,y-6,22,20,6)
      g.lineStyle(2,member.color,.9).strokeRoundedRect(x-11,y-6,22,20,6)
      g.fillStyle(member.skin).fillCircle(x,y-9,8)
      g.fillStyle(member.hair).fillRoundedRect(x-8,y-17,16,8,4)
      g.fillStyle(member.color).fillCircle(x,y+5,3)
      if(member.pose==='cheer'){
        // Small non-flashing response accents, not strobe effects.
        g.lineStyle(2,member.color,.45).lineBetween(x-15,y-24,x-20,y-28).lineBetween(x+15,y-24,x+20,y-28)
      }
    }
  }

  private updateLights(time:number){
    if(time-this.lastLight<33)return
    this.lastLight=time
    const clock=clubTransport.getFrame()
    const target=clock.running?readStudioSignal(sampleEngine.getOutputAnalyser(),this.samples):0
    const dt=this.lastCrowdTime<0?0:(time-this.lastCrowdTime)/1000
    this.lastCrowdTime=time
    const crowd=this.crowd.update({dt,signal:target,running:clock.running,step:clock.step,bars:clock.bars,
      reducedMotion:reducedMotion()})
    const low=getPreferences().effects==='low'
    const redraw=time-this.lastCrowdDraw>=(low?66:33)
    if(redraw){this.lastCrowdDraw=time;this.drawCrowd(crowd)}
    // Evaluate the same actual audio and audience sample once per visible
    // scene update. Free practice never feeds the rating model.
    if(isRatingActive())observeRating(clubTransport.getRatingClock(),{output:target,crowdEnergy:crowd.energy})
    if(time-this.lastBroadcast>=100){
      this.lastBroadcast=time
      publishCrowdSnapshot(crowd)
    }
    this.level+=(target-this.level)*(target > this.level ? .35 : .15)
    const l=this.level
    if(reducedMotion()||l<.007){
      if(this.floorDrawn){this.floorGlow.clear();this.floorDrawn=false}
      return
    }
    if(!redraw)return
    this.floorGlow.clear()
    this.floorDrawn=true
    const f=CLUB_FLOOR
    this.floorGlow.fillStyle(0xff4f9a,l*.12).fillCircle(550,136,120+l*40)
    this.floorGlow.fillStyle(0x48d8ff,l*.12).fillCircle(299,150,80+l*40).fillCircle(801,150,80+l*40)
    this.floorGlow.lineStyle(2+l*2,0xff4f9a,l*.65).lineBetween(40,33,CLUB_WIDTH-40,33)
    this.floorGlow.lineStyle(3,0x9875ff,l*.8).strokeRoundedRect(f.x,f.y,f.width,f.height,16)
    for(let row=0;row<5;row++)for(let col=0;col<10;col+=(low?2:1))
      this.floorGlow.fillStyle((row+col)%2?0x48d8ff:0x9875ff,l*.13).fillRoundedRect(f.x+12+col*56,f.y+12+row*56,52,52,5)
  }

  update(time:number){
    if(worldInput.area==='club'&&!worldInput.transitioning)this.updateLights(time)
    const camera=this.cameras.main
    const zoom=Math.max(.55,Math.min(1,camera.width/CLUB_WIDTH,camera.height/CLUB_HEIGHT))
    if(Math.abs(camera.zoom-zoom)>.001)camera.setZoom(zoom)
    if(worldControlsBlocked('club')){
      this.player.setVelocity(0)
      return
    }
    const keyboardAllowed=canUseWorldKeyboard()
    const x=Number((keyboardAllowed&&(this.cursors.right.isDown||this.keys.D.isDown))||touchMovement.right)-Number((keyboardAllowed&&(this.cursors.left.isDown||this.keys.A.isDown))||touchMovement.left)
    const y=Number((keyboardAllowed&&(this.cursors.down.isDown||this.keys.S.isDown))||touchMovement.down)-Number((keyboardAllowed&&(this.cursors.up.isDown||this.keys.W.isDown))||touchMovement.up)
    const direction=new Phaser.Math.Vector2(x,y).normalize().scale(225)
    this.player.setVelocity(direction.x,direction.y)
    if(x)this.player.setFlipX(x<0)
    this.shadow.setPosition(this.player.x,this.player.y+20)
    this.label.setPosition(this.player.x,this.player.y-38)
    if(time-this.lastPosition>80){this.lastPosition=time;publishClubPosition(this.player.x,this.player.y)}
    let nearest:WorldLocation|null=null
    let distance=CLUB_INTERACTION_RADIUS
    for(const station of CLUB_STATIONS){
      const d=Math.hypot(station.x-this.player.x,station.y-this.player.y)
      if(d<distance){nearest=station;distance=d}
    }
    if(nearest?.id!==this.nearby?.id){this.nearby=nearest;this.callbacks.onLocationChange(nearest)}
  }
}
