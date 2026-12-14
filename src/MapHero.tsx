import { useRef, type PointerEvent, type ReactNode } from 'react';
import Icon from './Icon';
export default function MapHero({children, focused, onGuide, guiding, canGuide}:{
  children:ReactNode; focused:boolean; onGuide():void; guiding:boolean; canGuide:boolean;
}) {
  const dust=useRef<HTMLDivElement>(null);
  function parallax(event:PointerEvent<HTMLElement>){
    if(event.pointerType!=='mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect=event.currentTarget.getBoundingClientRect();
    const x=(event.clientX-rect.left-rect.width/2)*.035;
    const y=(event.clientY-rect.top-rect.height/2)*.045;
    if(dust.current) dust.current.style.transform=`translate3d(${x}px,${y}px,0)`;
  }
  return <main className={focused?'hero hero-focused':'hero'} onPointerMove={parallax} onPointerLeave={()=>{if(dust.current) dust.current.style.transform='';}}>
    <div className="hero-dust" ref={dust} aria-hidden="true"><i/><i/><i/></div>
    {children}
    <div className="hero-copy">
      <p className="eyebrow"><span className="status-light"/> Музыкальный атлас</p>
      <h1><span>Поймай</span> <em>волну<span className="hero-period">.</span></em></h1>
      <p className="hero-description">Группы из городов России. Живой эфир со всего мира.</p>
      <button className="primary guide magnetic" disabled={!canGuide} aria-pressed={guiding} onClick={onGuide}>
        <Icon name={guiding?'stop':'play'}/>{guiding?'Остановить':'Экскурсия'}
      </button>
    </div>
  </main>;
}
