class PointerController {
  constructor(canvas, h) {
    this.canvas = canvas; this.h = h; this.pointers = new Map();
    this.lastDist = 0; this.lastMid = null; this.lastAng = 0; this.twist = 0; this.rotObj = false;
    this.downPos = null; this.moved = false; this.pinch = false; this.lastTapT = 0; this.lastTapP = null;
    canvas.addEventListener("pointerdown", e => this.onDown(e));
    canvas.addEventListener("pointermove", e => this.onMove(e));
    canvas.addEventListener("pointerup", e => this.onUp(e));
    let gestureScale=0,panUntil=0;
    const abort=()=>{gestureScale=0;panUntil=0;this.cancel()};
    for(const ev of ["pointercancel","lostpointercapture"])canvas.addEventListener(ev,e=>{if(this.pointers.has(e.pointerId))abort()});
    window.addEventListener?.("blur",abort);
    document.addEventListener?.("visibilitychange",()=>{if(document.hidden)abort()});
    window.addEventListener?.("resize",()=>{this.bounds=null});
    window.addEventListener?.("scroll",()=>{this.bounds=null},true);
    for(const ev of ["gesturestart","gesturechange","gestureend"])canvas.addEventListener(ev,e=>{
      e.preventDefault();
      if(ev==="gesturechange"&&gestureScale>0&&e.scale>0){
        const r=canvas.getBoundingClientRect();
        this.h.onZoom?.(e.scale/gestureScale,Number.isFinite(e.clientX)?e.clientX-r.left:r.width/2,Number.isFinite(e.clientY)?e.clientY-r.top:r.height/2);
      }
      gestureScale=ev==="gestureend"?0:e.scale||1;
    },{passive:false});
    canvas.addEventListener("wheel", e => {
      if(gestureScale){e.preventDefault();return}
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      if (e.shiftKey && !e.ctrlKey && this.h.onWheelRotate) return this.h.onWheelRotate(e.deltaY > 0 ? -15 : 15);
      if (e.ctrlKey) {
        const f = Math.exp(-Utils.clamp(e.deltaY, -80, 80) * 0.012);
        if (this.h.onZoom) this.h.onZoom(f, mx, my);
        return;
      }
      if(e.deltaMode===0&&(Math.abs(e.deltaX)>0||(!Number.isInteger(e.deltaY)&&Math.abs(e.deltaY)<12)))panUntil=Date.now()+140;
      if ((Date.now()<panUntil || e.altKey) && this.h.onWheelPan) {
        this.h.onWheelPan(-e.deltaX, -e.deltaY);
        return;
      }
      if (this.h.onZoom) {
        const step = e.deltaMode===0&&Math.abs(e.deltaY) < 40 ? Math.exp(-e.deltaY * 0.0045) : (e.deltaY < 0 ? 1.12 : 1 / 1.12);
        this.h.onZoom(step, mx, my);
      }
    }, { passive: false });
    canvas.addEventListener("contextmenu", e => e.preventDefault());
  }
  cancel() {
    const active=this.pointers.size;
    this.pointers.clear();this.pinch=false;this.rotObj=false;this.downPos=null;this.lastTapP=null;this.bounds=null;
    if(active)(this.h.onCancel||this.h.onTwoFingerStart)?.call(this.h);
  }
  rebase(){
    const [a,b]=this.pointers.values();
    this.twist=0;this.rotObj=false;this.lastDist=Math.hypot(b.x-a.x,b.y-a.y);
    this.lastMid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};this.lastAng=Math.atan2(b.y-a.y,b.x-a.x);
  }
  getPt(e) { const r = this.bounds||(this.bounds=this.canvas.getBoundingClientRect()); return { x: e.clientX - r.left, y: e.clientY - r.top, button: e.button }; }
  onDown(e) {
    this.bounds=null;try{this.canvas.setPointerCapture(e.pointerId)}catch{} const pt = this.getPt(e); this.pointers.set(e.pointerId, pt);
    if (this.pointers.size === 1) { this.downPos=pt; this.moved=false; this.pinch=false; this.rotObj=false; if(this.h.onSingleDown) this.h.onSingleDown(pt,e); }
    else if (this.pointers.size === 2) {
      this.pinch=true;this.lastTapP=null;this.rebase();
      if (this.h.onTwoFingerStart) this.h.onTwoFingerStart();
    }
  }
  onMove(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const prev = this.pointers.get(e.pointerId), pt = this.getPt(e); this.pointers.set(e.pointerId, pt);
    if (this.pointers.size === 2) {
      const [p1,p2]=[...this.pointers.values()], dist=Math.hypot(p2.x-p1.x,p2.y-p1.y), mid={x:(p1.x+p2.x)/2,y:(p1.y+p2.y)/2}, ang=Math.atan2(p2.y-p1.y,p2.x-p1.x);
      let dA = ang - this.lastAng; while(dA>Math.PI)dA-=Math.PI*2; while(dA<-Math.PI)dA+=Math.PI*2;
      if (this.h.canRotateSelected && this.h.canRotateSelected()) {
        this.twist += -dA*180/Math.PI;
        if (!this.rotObj && Math.abs(this.twist) > 9 && Math.abs(dist-this.lastDist)<Math.max(3,dist*.035)) { this.rotObj=true; if(this.h.onTwoFingerRotateStart) this.h.onTwoFingerRotateStart(); }
        if (this.rotObj && this.h.onTwoFingerRotate) { this.h.onTwoFingerRotate(this.twist); this.lastDist=dist; this.lastMid=mid; this.lastAng=ang; this.moved=true; return; }
      }
      if (this.h.onPinch) this.h.onPinch(this.lastDist>5?dist/this.lastDist:1, mid.x-this.lastMid.x, mid.y-this.lastMid.y, mid.x, mid.y);
      this.lastDist=dist; this.lastMid=mid; this.lastAng=ang; this.moved=true;
    } else if (this.pointers.size === 1 && !this.pinch) {
      if (this.downPos && Math.hypot(pt.x-this.downPos.x, pt.y-this.downPos.y) > 5) this.moved = true;
      if (this.h.onSingleMove) this.h.onSingleMove(pt, pt.x-prev.x, pt.y-prev.y, e);
    }
  }
  onUp(e) {
    if(!this.pointers.has(e.pointerId))return;
    const pt = this.getPt(e), was1 = this.pointers.size === 1 && !this.pinch; this.pointers.delete(e.pointerId);
    if(this.pointers.size===2){this.rebase();return}
    if (this.pointers.size < 2) this.rotObj = false;
    if (this.pointers.size === 0) {
      if (was1 && !this.moved && !(this.downPos?.button>0) && !(pt.button>0)) {
        const now = Date.now(), dbl = this.lastTapP && (now-this.lastTapT<320) && Math.hypot(pt.x-this.lastTapP.x, pt.y-this.lastTapP.y)<28;
        this.lastTapT = now; this.lastTapP = pt;
        if (dbl && this.h.onDoubleTap) this.h.onDoubleTap(pt, e); else if (this.h.onTap) this.h.onTap(pt, e);
      }
      if (was1 && this.h.onSingleUp) this.h.onSingleUp(pt, this.moved, e); this.pinch = false;
    } else if (this.pointers.size === 1) { this.moved = true; if (this.h.resumeSingleAfterPinch) this.pinch = false; }
  }
}

/* ============================================================================
   MODULE 6: PLAN 2D RENDERER
   - Red Editable Floor Polyline with draggable vertex handles!
   - Rich 2D Tableware (plates, glasses, forks/knives) on dining tables!
   - Photorealistic soft drop-shadows, wood grain, fabric cushions, AO
   ============================================================================ */
