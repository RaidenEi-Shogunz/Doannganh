import { ReactNode, useLayoutEffect, useRef } from 'react';

type Props = {
  labelledBy:string;
  width:'sm'|'lg'|'xl';
  onDismiss:()=>void;
  children:ReactNode;
};

export function ModalSheet({labelledBy,width,onDismiss,children}: Props) {
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    if (!el) return;
    const opener=document.activeElement;
    el.showModal();
    return ()=>{
      el.close();
      if(opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  },[]);
  const limit={sm:'max-w-sm',lg:'max-w-lg',xl:'max-w-xl'}[width];
  return <dialog ref={ref} aria-labelledby={labelledBy} onCancel={event=>{event.preventDefault();onDismiss();}}
    className={'modal-sheet m-auto max-h-[92dvh] w-[calc(100%_-_2rem)] overflow-y-auto overscroll-contain rounded-xl bg-white p-0 shadow-xl backdrop:bg-slate-950/55 '+limit}>
    {children}
  </dialog>;
}
