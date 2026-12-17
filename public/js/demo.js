/* Conteúdo de demonstração dos modelos — claramente identificado como exemplo */

function demoPhoto(label, [c1, c2, c3], seed = 1) {
  const cx = 180 + seed * 90;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700" viewBox="0 0 900 700">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="${c1}"/><stop offset="0.55" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/>
    </linearGradient>
    <radialGradient id="r" cx="0.7" cy="0.22" r="0.8">
      <stop stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="900" height="700" fill="url(#g)"/>
  <rect width="900" height="700" fill="url(#r)"/>
  <circle cx="${cx}" cy="180" r="150" fill="#ffffff" opacity="0.1"/>
  <circle cx="${760 - seed * 50}" cy="540" r="230" fill="#ffffff" opacity="0.07"/>
  <path d="M450 500 C 370 420, 285 365, 285 288 C 285 225, 337 192, 390 192 C 421 192, 443 208, 450 233 C 457 208, 479 192, 510 192 C 563 192, 615 225, 615 288 C 615 365, 530 420, 450 500 Z" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="3"/>
  <text x="450" y="612" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="30" fill="#ffffff" fill-opacity="0.88">${label}</text>
  <text x="450" y="648" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="15" letter-spacing="4" fill="#ffffff" fill-opacity="0.55">EXEMPLO · ENTRELAÇOS</text>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const PALETTES = {
  rosa: [
    ['#f4c8d0', '#c05a72', '#6b1d33'],
    ['#f7d9cf', '#cf7a86', '#8e2c46'],
    ['#ecc9da', '#9c5b7c', '#4a1226'],
    ['#f6d6c8', '#b96b6b', '#5e1830'],
  ],
  vinho: [
    ['#e6b3b0', '#8d3b4c', '#260710'],
    ['#f0cfa8', '#a86b4f', '#3a1020'],
    ['#d9a7b4', '#7a2c44', '#2d0712'],
    ['#e8c2b8', '#96594f', '#301016'],
  ],
  noite: [
    ['#d8c6ef', '#6d4f96', '#0e0b1e'],
    ['#f0c8d8', '#8a4f7a', '#1a0f28'],
    ['#c9d4f0', '#4f5c8a', '#0d0d22'],
    ['#e7c9b8', '#8a5c5c', '#150d1e'],
  ],
  jardim: [
    ['#e6ddc8', '#8b9c7d', '#2c3b2f'],
    ['#f0d5cd', '#b07a80', '#4a2a30'],
    ['#d8e0cc', '#71856b', '#26332a'],
    ['#f2e2c9', '#a58a5f', '#3d3222'],
  ],
};

function makeMedia(theme) {
  const palette = PALETTES[theme] || PALETTES.rosa;
  const captions = ['Nosso primeiro verão', 'Aquela viagem', 'Domingo qualquer', 'O dia do sim'];
  return captions.map((caption, i) => ({
    id: `demo-${theme}-${i}`,
    kind: 'image',
    caption,
    url: demoPhoto(caption, palette[i % palette.length], i + 1),
  }));
}

/**
 * Monta um presente de demonstração completo.
 * Nomes, datas e textos são exemplos, exibidos com o selo "Demonstração".
 */
export function demoGift(template) {
  const themeByTemplate = {
    'nossa-historia': 'rosa',
    retrospectiva: 'vinho',
    carta: 'rosa',
    'nosso-tempo': 'noite',
    caixa: 'jardim',
    pedido: 'vinho',
  };
  const theme = themeByTemplate[template] || 'rosa';
  const media = makeMedia(theme);
  const [m0, m1, m2, m3] = media;

  const base = {
    slug: `demo-${template}`,
    template,
    theme,
    melody: 'serenata',
    animation: 'romantica',
    senderName: 'Ana',
    recipientName: 'Bia',
    title: 'Nossa história em pedacinhos',
    openingMessage: 'Fiz isso pensando em você. Abra devagar, com som.',
    relationshipStart: '2021-06-12',
    media,
    demo: true,
  };

  if (template === 'nossa-historia') {
    return {
      ...base,
      content: {
        story: [
          { date: '2021-06-12', title: 'O dia em que tudo começou', text: 'Um café, uma conversa que não queria terminar e a sensação de já se conhecer há anos.', mediaId: m0.id },
          { date: '2021-08-04', title: 'O primeiro beijo', text: 'Chovia. A gente ria. E o mundo inteiro ficou pequeno demais.', mediaId: m1.id },
          { date: '2022-01-15', title: 'Nossa primeira viagem', text: 'Pegamos a estrada sem planejar nada e voltamos com a certeza de que dava certo.', mediaId: m2.id },
          { date: '2024-03-09', title: 'O dia do sim', text: 'Não foi um pedido formal. Foi um “quero isso para sempre” dito olhando nos olhos.', mediaId: m3.id },
        ],
        closing: 'E isso é só o começo. Com amor, Ana.',
      },
    };
  }

  if (template === 'retrospectiva') {
    return {
      ...base,
      content: {
        story: [
          { date: '2021-06-12', title: 'O começo', text: 'Quem diria que aquele café viraria tudo isso.', mediaId: m0.id },
          { date: '2021-08-04', title: 'O primeiro beijo', text: 'A chuva lá fora e o barulho do meu coração aqui dentro.', mediaId: m1.id },
          { date: '2022-01-15', title: 'Nossa primeira viagem', text: 'O mapa amassado, a risada no carro, o pôr do sol que a gente quase perdeu.', mediaId: m2.id },
          { date: '2024-03-09', title: 'Para sempre, com começo', text: 'Alguns momentos a gente não esquece. A gente escolhe viver de novo.', mediaId: m3.id },
        ],
        closing: 'O próximo capítulo é agora, com você.',
      },
    };
  }

  if (template === 'carta') {
    return {
      ...base,
      content: {
        letter:
          'Meu amor,\n\nTem coisas que eu nunca consegui dizer em voz alta sem que a voz falhasse antes. Então escrevi.\n\nObrigada por ficar. Pelos domingos sem pressa, pelas risadas no meio de discussões bobas, pelo jeito que você guarda os meus detalhes como se fossem joias.\n\nSe eu pudesse escolher de novo, em qualquer versão do mundo, escolheria você. E escolheria mais uma vez, sem pensar duas vezes.\n\nEu te amo de um jeito que cabe nos dias comuns.',
        closing: 'Com todo o meu carinho, Ana.',
      },
    };
  }

  if (template === 'nosso-tempo') {
    return {
      ...base,
      content: {
        timeMessage: 'Cada segundo daqui é um segundo a mais com você. E ainda parece pouco.',
        story: [
          { date: '2021-06-12', title: 'O primeiro café', text: 'O dia em que o tempo começou a contar.', mediaId: m0.id },
          { date: '2022-01-15', title: 'Primeira viagem', text: 'Descobrimos que o melhor lugar é onde a gente está junto.', mediaId: m2.id },
          { date: '2024-03-09', title: 'O sim', text: 'A data que a gente vai contar para os netos.', mediaId: m3.id },
        ],
        closing: 'Para o resto dos nossos segundos. ♥',
      },
    };
  }

  if (template === 'caixa') {
    return {
      ...base,
      content: {
        boxItems: [
          { type: 'foto', title: 'Nossa primeira foto juntos', text: 'Você de olho fechado. Eu apaixonado. Clássico.', mediaId: m0.id, emoji: '📷' },
          { type: 'carta', title: 'Uma cartinha para os dias difíceis', text: 'Se você está lendo isso em um dia ruim: respira. Eu estou aqui. E mesmo quando não estou por perto, estou. Lembra do que a gente já atravessou? Isso também passa.', mediaId: null, emoji: '💌' },
          { type: 'foto', title: 'Aquela viagem', text: 'O pôr do sol que a gente quase perdeu por causa do mapa errado.', mediaId: m2.id, emoji: '🌅' },
          { type: 'surpresa', title: 'Um desejo', text: 'Que a gente nunca perca a mania de rir do próprio cansaço. Que a gente continue escolhendo um ao outro nos dias em que for difícil.', mediaId: null, emoji: '✨' },
          { type: 'foto', title: 'O dia do sim', text: 'A data que virou nosso endereço.', mediaId: m3.id, emoji: '💍' },
          { type: 'surpresa', title: 'Uma promessa', text: 'Eu prometo: presença. Mesmo quando o mundo estiver barulhento. Mesmo quando for mais fácil desistir. Presença.', mediaId: null, emoji: '🤍' },
        ],
        closing: 'Abra a caixa sempre que precisar lembrar do quanto é amada.',
      },
    };
  }

  return {
    ...base,
    template: 'pedido',
    content: {
      question: {
        kind: 'namoro',
        text: 'Quer continuar essa história comigo?',
        yesMessage: 'Você disse sim! Que venham todas as próximas páginas.',
        noMessage: 'Tudo bem. O que eu sinto não muda, mas respeito o seu tempo.',
      },
      story: [
        { date: '', title: 'Tem uma coisa que eu preciso te perguntar', text: 'Faz tempo que eu queria encontrar o momento certo. Acho que ele é agora.', mediaId: m0.id },
        { date: '', title: 'Não é sobre um dia perfeito', text: 'É sobre os dias imperfeitos que eu quero dividir com você.', mediaId: m1.id },
      ],
      closing: 'Ana',
    },
  };
}
