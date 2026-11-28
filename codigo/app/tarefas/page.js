'use client';
import { Tarefas } from '@/components/Equipe';
export default function Pagina() {
  return (<><h1 className="h1">Tarefas</h1><p className="mute" style={{ marginTop: -10 }}>Suas tarefas, as que você criou e as dos clientes que você atende.</p><Tarefas comCliente /></>);
}
