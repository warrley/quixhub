import type { TourPageKey, TourStep } from './tourLogic';

export const SYSTEM_TOUR_STEPS: TourStep[] = [
  {
    id: 'sys-welcome',
    badge: 'Bem-vindo à UFC Quixadá',
    title: 'Conheça o QuixHub',
    description:
      'Sua central acadêmica feita para a comunidade do Campus de Quixadá: provas anteriores, opiniões anônimas sobre turmas, cardápio do RU e calculadora de IRA no mesmo lugar.',
    placement: 'center',
  },
  {
    id: 'sys-search',
    badge: 'Atalho: tecla /',
    title: 'Busca global inteligente',
    description:
      'Procure rapidamente qualquer disciplina, código (ex: QXD0084), professor ou material direto pela barra do topo. Pressione / de qualquer tela para focar aqui.',
    target: 'header-search',
    placement: 'bottom',
  },
  {
    id: 'sys-catalogo',
    badge: 'Passo 1 de 5 · Módulos',
    title: 'Catálogo do campus',
    description:
      'Consulte ementas, carga horária e pré-requisitos das disciplinas. Marque as que você está cursando para acompanhar materiais e novidades direto na tela inicial.',
    target: 'nav-catalogo',
    placement: 'right',
  },
  {
    id: 'sys-opinioes',
    badge: 'Anonimato criptográfico',
    title: 'Opiniões de turmas',
    description:
      'Veja como são provas, trabalhos e presença com cada professor antes da matrícula — e envie sua avaliação protegida por hash secreto + moderação ética por IA.',
    target: 'nav-opinioes',
    placement: 'right',
  },
  {
    id: 'sys-materiais',
    badge: 'Acervo da turma',
    title: 'Materiais e pré-visualização',
    description:
      'Acesse provas anteriores, resumos e códigos enviados pelos colegas, já com visualização na própria página e aprovação automática por IA.',
    target: 'nav-materiais',
    placement: 'right',
  },
  {
    id: 'sys-ira',
    badge: '100% no seu navegador',
    title: 'Calculadora e Simulador de IRA',
    description:
      'Importe o PDF do histórico do SIGAA com privacidade total, descubra sua posição no curso e simule notas futuras antes de trancar ou cursar uma cadeira.',
    target: 'nav-ira',
    placement: 'right',
  },
  {
    id: 'sys-cardapio-help',
    badge: 'Sempre à mão',
    title: 'RU de Quixadá e tutoriais por tela',
    description:
      'No menu também fica o Cardápio diário do RU! E a partir de agora, ao abrir cada página você verá um guia específico — ou clique neste botão de ajuda (?) quando quiser rever.',
    target: 'tour-help-btn',
    placement: 'bottom',
  },
];

export const PAGE_TOURS: Record<TourPageKey, { label: string; steps: TourStep[] }> = {
  home: {
    label: 'Início',
    steps: [
      {
        id: 'home-hero',
        badge: 'Painel inicial',
        title: 'Resumo do seu semestre',
        description:
          'Aqui no topo você confere quantas disciplinas está acompanhando e quantos materiais a comunidade já compartilhou para elas — além de atalhos rápidos para explorar ou enviar.',
        target: 'home-hero',
        placement: 'bottom',
      },
      {
        id: 'home-tracked',
        badge: 'Personalização',
        title: 'Suas disciplinas acompanhadas',
        description:
          'As cadeiras que você marcar como "Acompanhando" no catálogo aparecem fixadas aqui para acesso em um clique.',
        target: 'home-tracked',
        placement: 'top',
      },
      {
        id: 'home-ru',
        badge: 'Rotina no campus',
        title: 'Hoje no RU',
        description:
          'Confira o prato principal e a opção vegetariana do almoço e do jantar no RU do Cedro antes de ir para a fila.',
        target: 'home-ru',
        placement: 'left',
      },
      {
        id: 'home-perf',
        badge: 'Desempenho',
        title: 'Seu IRA e ranking na lateral',
        description:
          'Seus dados do histórico do SIGAA e o comparativo do seu curso ficam sempre aqui na lateral direita, sem poluir o topo.',
        target: 'home-performance',
        placement: 'left',
      },
    ],
  },
  catalogo: {
    label: 'Catálogo',
    steps: [
      {
        id: 'cat-search',
        badge: 'Catálogo',
        title: 'Encontre qualquer disciplina',
        description:
          'Digite o nome da cadeira ou o código QXD para filtrar instantaneamente as disciplinas do Campus de Quixadá.',
        target: 'catalogo-search',
        placement: 'bottom',
      },
      {
        id: 'cat-filters',
        badge: 'Filtros rápidos',
        title: 'Filtre por acompanhamento e atividade',
        description:
          'Alterne entre todas as disciplinas, somente as que você acompanha, ou aquelas que já têm provas e opiniões publicadas.',
        target: 'catalogo-filters',
        placement: 'bottom',
      },
      {
        id: 'cat-grid',
        badge: 'Detalhes',
        title: 'Abra a ficha da disciplina',
        description:
          'Cada card mostra carga horária, quantidade de materiais e avaliações. Clique em qualquer um para ver ementa, pré-requisitos e professores.',
        target: 'catalogo-grid',
        placement: 'top',
      },
    ],
  },
  'catalogo-detalhe': {
    label: 'Disciplina',
    steps: [
      {
        id: 'disc-track',
        badge: 'Acompanhamento',
        title: 'Fixe esta disciplina no seu painel',
        description:
          'Clique aqui para acompanhar ou deixar de acompanhar — ela aparece automaticamente na sua tela inicial e filtra seus materiais recentes.',
        target: 'disciplina-track',
        placement: 'left',
      },
      {
        id: 'disc-materials',
        badge: 'Acervo',
        title: 'Materiais da cadeira',
        description:
          'Veja provas e resumos desta disciplina e contribua enviando um arquivo novo direto pelo atalho "+ Enviar material".',
        target: 'disciplina-materials',
        placement: 'top',
      },
      {
        id: 'disc-profs',
        badge: 'Histórico de ofertas',
        title: 'Opiniões por professor',
        description:
          'Compare como cada docente conduziu a disciplina em termos de material, dificuldade de provas, trabalhos e chamada.',
        target: 'disciplina-professors',
        placement: 'left',
      },
    ],
  },
  opinioes: {
    label: 'Opiniões',
    steps: [
      {
        id: 'op-tabs',
        badge: 'Opiniões',
        title: 'Explore turmas ou acompanhe seus envios',
        description:
          'Em "Explorar turmas" você consulta feedbacks públicos; em "Minhas opiniões" vê todas as avaliações que enviou, o status de publicação e o motivo da moderação.',
        target: 'opinioes-tabs',
        placement: 'bottom',
      },
      {
        id: 'op-search',
        badge: 'Busca direcionada',
        title: 'Pesquise por professor ou disciplina',
        description:
          'Busque pelo nome do professor, matéria ou código para encontrar rapidamente a turma que você cursou ou pretende cursar.',
        target: 'opinioes-search',
        placement: 'bottom',
      },
      {
        id: 'op-list',
        badge: 'Visão geral vs semestre',
        title: 'Clique no professor ou direto no semestre',
        description:
          'Clicando no nome do professor você vê o histórico consolidado; clicando nos selos de semestre (ex: 2025.2) abre a turma exata para avaliar.',
        target: 'opinioes-list',
        placement: 'top',
      },
    ],
  },
  'opinioes-turma': {
    label: 'Opinião da turma',
    steps: [
      {
        id: 'turma-metrics',
        badge: 'Métricas estruturadas',
        title: 'Termômetro objetivo da turma',
        description:
          'As notas de material, provas, trabalhos, frequência e trabalho em grupo mostram o formato real da disciplina com este professor.',
        target: 'turma-metrics',
        placement: 'bottom',
      },
      {
        id: 'turma-cta',
        badge: '1 envio por turma',
        title: 'Dê ou edite sua opinião com sigilo',
        description:
          'É permitido 1 envio por professor + disciplina + semestre. Você pode editar quando quiser e sua identidade nunca fica vinculada ao comentário.',
        target: 'turma-cta',
        placement: 'left',
      },
      {
        id: 'turma-comments',
        badge: 'Moderação por IA',
        title: 'Dicas construtivas da comunidade',
        description:
          'Os comentários passam por triagem automática para manter dicas úteis sobre provas e didática sem ataques pessoais.',
        target: 'turma-comments',
        placement: 'top',
      },
    ],
  },
  'opinioes-professor': {
    label: 'Visão geral do professor',
    steps: [
      {
        id: 'prof-metrics',
        badge: 'Histórico consolidado',
        title: 'Média entre todos os semestres',
        description:
          'Aqui você enxerga os indicadores e comentários reunidos de todas as vezes em que esse professor ofertou a disciplina.',
        target: 'prof-metrics',
        placement: 'bottom',
      },
      {
        id: 'prof-sem',
        badge: 'Novo semestre',
        title: 'Abra ou crie um semestre específico',
        description:
          'Quer avaliar um semestre que ainda não aparece na lista? Digite no formato AAAA.N (ex: 2026.1) para criar a oferta na hora e opinar.',
        target: 'prof-semester-form',
        placement: 'left',
      },
    ],
  },
  materiais: {
    label: 'Materiais',
    steps: [
      {
        id: 'mat-upload',
        badge: 'Contribuição',
        title: 'Compartilhe provas e resumos',
        description:
          'Envie PDFs, fotos ou códigos pelo botão "+ Enviar material". Fotos e PDFs pesados são comprimidos automaticamente antes da revisão por IA.',
        target: 'materiais-upload-cta',
        placement: 'bottom',
      },
      {
        id: 'mat-filters',
        badge: 'Busca e tipo',
        title: 'Filtre por tipo e ordenação',
        description:
          'Separe facilmente Provas, Resumos, Códigos e Trabalhos e escolha ordenar pelos mais úteis ou pelos envios mais recentes.',
        target: 'materiais-filters',
        placement: 'bottom',
      },
      {
        id: 'mat-list',
        badge: 'Organização',
        title: 'Agrupado por disciplina',
        description:
          'Cada card abre uma página com pré-visualização inline do PDF, imagem ou código fonte — sem precisar baixar às cegas.',
        target: 'materiais-list',
        placement: 'top',
      },
    ],
  },
  'materiais-detalhe': {
    label: 'Visualizar material',
    steps: [
      {
        id: 'mat-det-preview',
        badge: 'Preview seguro',
        title: 'Pré-visualização direto na tela',
        description:
          'Leia PDFs, confira fotos de provas ou inspecione código-fonte aqui mesmo (basta estar logado com sua conta UFC).',
        target: 'material-preview',
        placement: 'right',
      },
      {
        id: 'mat-det-actions',
        badge: 'Avaliação útil',
        title: 'Baixe e marque se ajudou',
        description:
          'Baixe uma cópia para estudar offline e clique em "Isso me ajudou" para destacar os melhores materiais no topo das buscas.',
        target: 'material-actions',
        placement: 'left',
      },
    ],
  },
  'materiais-enviar': {
    label: 'Enviar material',
    steps: [
      {
        id: 'up-meta',
        badge: 'Metadados',
        title: 'Informe disciplina, tipo e título',
        description:
          'A IA usa esses dados junto com o conteúdo do arquivo para verificar relevância e publicar materiais legítimos na hora.',
        target: 'upload-metadata',
        placement: 'bottom',
      },
      {
        id: 'up-drop',
        badge: 'Preview + Compressão',
        title: 'Escolha o arquivo e confira o preview',
        description:
          'Aceita PDF, imagens, código ou compactados até 25 MB. Imagens e PDFs grandes são otimizados automaticamente e aparecem em prévia antes do envio.',
        target: 'upload-dropzone',
        placement: 'top',
      },
      {
        id: 'up-priv',
        badge: 'Anonimato opcional',
        title: 'Escolha aparecer ou enviar anônimo',
        description:
          'Você decide se quer receber os créditos pelo envio ou manter seu nome oculto para os demais alunos.',
        target: 'upload-privacy',
        placement: 'top',
      },
    ],
  },
  ira: {
    label: 'Calculadora de IRA',
    steps: [
      {
        id: 'ira-priv',
        badge: 'Zero envio ao servidor',
        title: 'Processado 100% no seu navegador',
        description:
          'Seu histórico nunca sai do seu dispositivo — todo o cálculo, gráficos e comparações funcionam localmente com anonimato.',
        target: 'ira-privacy',
        placement: 'bottom',
      },
      {
        id: 'ira-imp',
        badge: 'Importação rápida',
        title: 'Suba o PDF do histórico do SIGAA',
        description:
          'Arraste seu histórico escolar em PDF aqui para preencher automaticamente todas as disciplinas, notas, cargas horárias e semestres.',
        target: 'ira-import',
        placement: 'bottom',
      },
      {
        id: 'ira-man',
        badge: 'Adição manual',
        title: 'Simule novas cadeiras manualmente',
        description:
          'Você também pode lançar disciplinas futuras ou avulsas aqui para testar cenários antes da matrícula.',
        target: 'ira-manual',
        placement: 'top',
      },
    ],
  },
  cardapio: {
    label: 'Cardápio do RU',
    steps: [
      {
        id: 'ru-ctrls',
        badge: 'Alérgenos & Semanas',
        title: 'Navegue entre semanas e marque alérgenos',
        description:
          'Avance ou volte entre semanas e selecione Glúten ou Lactose para destacar automaticamente os pratos que contêm esses ingredientes.',
        target: 'cardapio-controls',
        placement: 'bottom',
      },
      {
        id: 'ru-days',
        badge: 'Dias úteis',
        title: 'Alterne entre os dias da semana',
        description:
          'O ponto colorido indica o dia de hoje. Toque em qualquer dia para carregar o cardápio oficial do RU de Quixadá.',
        target: 'cardapio-days',
        placement: 'bottom',
      },
      {
        id: 'ru-meals',
        badge: 'Almoço e Jantar',
        title: 'Pratos detalhados e opção vegetariana',
        description:
          'Confira principal, opção vegetariana em destaque verde, guarnição, salada e sobremesa — além de atalhos rápidos para saldo e GRU no topo.',
        target: 'cardapio-meals',
        placement: 'top',
      },
    ],
  },
  moderacao: {
    label: 'Fila de moderação',
    steps: [
      {
        id: 'mod-tabs',
        badge: 'Painel Admin',
        title: 'Alterne entre Materiais e Comentários',
        description:
          'Apenas casos ambíguos, compactados ou momentos em que a IA ficou indisponível caem nesta fila manual.',
        target: 'moderacao-tabs',
        placement: 'bottom',
      },
      {
        id: 'mod-list',
        badge: 'Triagem assistida',
        title: 'Pré-visualize e decida em um clique',
        description:
          'Use "Pré-visualizar" para inspecionar PDFs/imagens sem baixar e aprove ou rejeite com remoção automática de arquivos rejeitados do disco.',
        target: 'moderacao-list',
        placement: 'top',
      },
    ],
  },
  calendario: {
    label: 'Calendário',
    steps: [
      {
        id: 'cal-filter',
        badge: 'Suas disciplinas',
        title: 'Filtre pelas cadeiras que você segue',
        description:
          'Alterne entre "Minhas disciplinas" (as que você acompanha no catálogo) e "Todas do campus" para focar só nas suas provas e entregas.',
        target: 'calendario-filter',
        placement: 'bottom',
      },
      {
        id: 'cal-add',
        badge: 'Colaborativo',
        title: 'Marque provas, entregas e seminários',
        description:
          'Qualquer aluno pode cadastrar uma data importante. As suas disciplinas acompanhadas aparecem primeiro na lista!',
        target: 'calendario-add',
        placement: 'bottom',
      },
      {
        id: 'cal-grid',
        badge: 'Visão mensal',
        title: 'Clique em um dia para filtrar',
        description:
          'Os pontos coloridos indicam eventos cadastrados. Toque em qualquer dia para ver somente as datas marcadas nele.',
        target: 'calendario-grid',
        placement: 'top',
      },
    ],
  },
  fluxograma: {
    label: 'Fluxograma',
    steps: [
      {
        id: 'flux-overview',
        badge: 'Trilha interativa',
        title: 'Monte seu fluxograma personalizado',
        description:
          'Adicione disciplinas do catálogo ou blocos livres, arraste para organizar por semestre e conecte setas de pré-requisito.',
        placement: 'center',
      },
    ],
  },
  perfil: {
    label: 'Perfil',
    steps: [
      {
        id: 'perf-overview',
        badge: 'Preferências',
        title: 'Suas turmas e notificações',
        description:
          'Gerencie as disciplinas que você acompanha e ajuste os lembretes do seu perfil no QuixHub.',
        placement: 'center',
      },
    ],
  },
};
