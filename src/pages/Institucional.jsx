import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { NOME_LOJA, aplicarSeo } from '../config/seo';

const secoes = [
  ['termos', 'Termos e Condições', 'Ao acessar a Boo Sportwear, criar uma conta ou realizar uma compra, o cliente declara que os dados informados são verdadeiros e concorda com os preços, prazos e condições apresentados antes da finalização do pedido. Pedidos dependem da confirmação de estoque e pagamento.'],
  ['privacidade', 'Privacidade', 'Tratamos nome, e-mail, telefone, endereço e dados do pedido somente para autenticar a conta, processar compras, realizar entregas, prestar suporte, prevenir fraudes e cumprir obrigações legais. O titular pode solicitar acesso ou correção pelos canais oficiais da loja.'],
  ['trocas-e-devolucoes', 'Trocas e Devoluções', 'Compras online podem ser devolvidas em até 7 dias corridos após o recebimento, conforme a legislação aplicável. A peça deve estar sem sinais de uso, lavagem ou alteração, com etiquetas e acessórios. Para solicitar atendimento, informe o número do pedido e o motivo.'],
  ['envios-e-prazos', 'Envios e Prazos', 'O valor e a previsão de entrega são calculados pelo CEP. O prazo começa depois da confirmação do pagamento. Revise o endereço antes de comprar; greves, clima, áreas com restrição e outros eventos externos podem alterar a previsão da transportadora.'],
];

const titulosPorRota = {
  '/politicas': 'Políticas da Loja',
  '/termos': 'Termos e Condições',
  '/privacidade': 'Política de Privacidade',
  '/trocas-e-devolucoes': 'Trocas e Devoluções',
  '/envios-e-prazos': 'Envios e Prazos',
};

export default function Institucional() {
  const { pathname } = useLocation();

  useEffect(() => {
    const titulo = titulosPorRota[pathname] || titulosPorRota['/politicas'];
    aplicarSeo({
      titulo: `${titulo} | ${NOME_LOJA}`,
      descricao: 'Termos, privacidade, trocas e devoluções em até 7 dias e prazos de envio da BOO Sportwear.',
      caminho: '/politicas',
    });
    const ancora = document.getElementById(pathname.slice(1));
    if (ancora) ancora.scrollIntoView();
  }, [pathname]);

  return (
    <main className="min-h-screen bg-white px-6 py-10 sm:py-16 text-zinc-900">
      <article className="max-w-3xl mx-auto">
        <Link to="/" className="text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-500 hover:text-black">Voltar para a loja</Link>
        <p className="mt-14 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">Boo Sportwear</p>
        <h1 className="mt-3 text-3xl sm:text-5xl font-black uppercase tracking-tight">Políticas da Loja</h1>
        <div className="mt-12 space-y-12">
          {secoes.map(([id, titulo, texto]) => (
            <section key={id} id={id} className="scroll-mt-8">
              <h2 className="text-sm font-bold uppercase tracking-wider">{titulo}</h2>
              <p className="mt-4 text-sm leading-7 text-zinc-600">{texto}</p>
            </section>
          ))}
        </div>
        <p className="mt-16 text-[11px] text-zinc-400">Última atualização: 12 de agosto de 2026.</p>
      </article>
    </main>
  );
}
