import React from 'react';
export function Card({children,className='',...props}){return <section className={`card spotlight ${className}`} {...props}>{children}</section>}
export function Badge({children,tone='neutral'}){return <span className={`badge ${tone}`}><i/>{children}</span>}
export function EmptyState({title='Nothing here yet',detail='New activity will appear here.'}){return <div className="empty"><span>⌁</span><b>{title}</b><small>{detail}</small></div>}
export function ProgressRing({value=0,size=54}){return <div className="ring" style={{'--progress':`${value*3.6}deg`,'--size':`${size}px`}}><b>{value}%</b></div>}
