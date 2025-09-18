

// ==========================================================================
// 1. VARIÁVEIS GLOBAIS E CONSTANTES
// ==========================================================================
let chartPrincipal;
let graficoAtivo = 0; // 0: Lucro, 1: Receita/Custo

const INPUT_IDS = [
    "precoProduto", "custoProduto", "quantidadeVendida", "aluguel", "contas",
    "quantidadeFuncionarios", "salarioFuncionario", "comissaoEquipe", "imposto"
];

// ==========================================================================
// 2. INICIALIZAÇÃO
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
    initializeEventListeners();
    initializeDrawerResizing();
    validateAllInputs();
});

// ==========================================================================
// 3. FUNÇÕES DE UTILIDADE
// ==========================================================================

/**
 * Formata um número para o padrão monetário brasileiro (R$).
 * @param {number} val - O valor a ser formatado.
 * @returns {string} O valor formatado como string.
 */
function formatBR(val) {
    if (typeof val !== 'number' || !isFinite(val)) return 'R$ 0,00';
    return `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Cria um gradiente de preenchimento para as áreas do gráfico.
 * @param {CanvasRenderingContext2D} ctx - O contexto do canvas do gráfico.
 * @param {string} color - A cor base do gradiente ('#2ecc71' para lucro, '#e74c3c' para prejuízo).
 * @returns {CanvasGradient} O objeto de gradiente.
 */
function createGradient(ctx, color) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    const rgbaColor = color === "#2ecc71" ? "46,204,113" : "231,76,60";
    gradient.addColorStop(0, `rgba(${rgbaColor},0.25)`);
    gradient.addColorStop(1, `rgba(${rgbaColor},0.05)`);
    return gradient;
}

// ==========================================================================
// 4. LÓGICA DE CÁLCULO (CORE)
// ==========================================================================

/**
 * Orquestra a análise completa: lê inputs, calcula e atualiza a UI.
 */
function runAnalysis() {
    if (!validateAllInputs()) return;

    const inputs = getFormInputs();
    const results = performCalculations(inputs);
    const plotData = generatePlotData(results, inputs.quantidadeVendida);
    
    updateUI(results, plotData, inputs);
}

/**
 * Coleta e retorna todos os valores do formulário de entrada.
 * @returns {object} Um objeto com todos os valores de entrada.
 */
function getFormInputs() {
    const values = {};
    INPUT_IDS.forEach(id => {
        values[id] = +document.getElementById(id).value || 0;
    });
    values.comissaoPercent = values.comissaoEquipe / 100;
    values.impostoPercent = values.imposto / 100;
    return values;
}

/**
 * Realiza todos os cálculos de negócio com base nos inputs.
 * @param {object} inputs - O objeto de valores de entrada.
 * @returns {object} Um objeto com todos os resultados dos cálculos.
 */
function performCalculations(inputs) {
    const {
        precoProduto, custoProduto, quantidadeVendida, aluguel, contas,
        quantidadeFuncionarios, salarioFuncionario, comissaoPercent, impostoPercent
    } = inputs;

    const receitaTotal = precoProduto * quantidadeVendida;

    const custoTotalSalariosComImpostos = quantidadeFuncionarios * (salarioFuncionario + (salarioFuncionario * impostoPercent));
    const custoFixo = aluguel + contas + custoTotalSalariosComImpostos;

    const comissaoPorUnidade = precoProduto * comissaoPercent;
    const impostoSobreComissao = comissaoPorUnidade * impostoPercent;
    const custoVariavelUnit = custoProduto + comissaoPorUnidade + impostoSobreComissao;
    const custoVariavel = custoVariavelUnit * quantidadeVendida;
    
    const custoTotal = custoFixo + custoVariavel;
    const lucroBruto = receitaTotal - custoTotal;
    
    const margemContribuicaoUnit = precoProduto - custoVariavelUnit;
    const pontoEquilibrioUnidades = margemContribuicaoUnit > 0 ? custoFixo / margemContribuicaoUnit : 0;
    
    return {
        receitaTotal, custoFixo, custoVariavel, custoTotal, lucroBruto,
        pontoEquilibrioUnidades, margemContribuicaoUnit, custoVariavelUnit,
        comissaoPorUnidade, impostoSobreComissao
    };
}

/**
 * Gera os dados (arrays) para a plotagem dos gráficos.
 * @param {object} results - O objeto com os resultados dos cálculos.
 * @param {number} quantidadeVendida - A quantidade vendida para definir a escala do eixo X.
 * @returns {object} Um objeto com os arrays de dados para o gráfico (valoresX, receitas, etc.).
 */
function generatePlotData(results, quantidadeVendida) {
    const { custoFixo, custoVariavelUnit, pontoEquilibrioUnidades } = results;
    const precoProduto = +document.getElementById('precoProduto').value || 0;

    const maxX = Math.max(quantidadeVendida, Math.ceil(pontoEquilibrioUnidades), 180);
    const step = Math.max(1, Math.floor(maxX / 40));
    
    let valoresX = [];
    for (let x = 0; x <= maxX; x += step) valoresX.push(x);
    if (pontoEquilibrioUnidades > 0 && !valoresX.includes(Math.ceil(pontoEquilibrioUnidades))) {
        valoresX.push(Math.ceil(pontoEquilibrioUnidades));
    }
    valoresX = [...new Set(valoresX)].sort((a, b) => a - b);

    const receitas = valoresX.map(x => precoProduto * x);
    const custos = valoresX.map(x => custoFixo + custoVariavelUnit * x);
    const lucros = receitas.map((r, i) => r - custos[i]);

    return { valoresX, receitas, custos, lucros, pontoEquilibrioAtual: pontoEquilibrioUnidades };
}

// ==========================================================================
// 5. ATUALIZAÇÃO DA INTERFACE DO UTILIZADOR (UI)
// ==========================================================================

/**
 * Orquestra a atualização de todos os componentes visuais.
 * @param {object} results - Resultados dos cálculos.
 * @param {object} plotData - Dados para os gráficos.
 * @param {object} inputs - Valores de entrada para os tooltips.
 */
function updateUI(results, plotData, inputs) {
    const resumoCards = document.getElementById("resumoCards");
    const quadroGrafico = document.querySelector(".quadroGrafico");
    if (resumoCards.classList.contains("initial-hide")) {
        resumoCards.classList.remove("initial-hide");
        quadroGrafico.classList.remove("initial-hide");
        resumoCards.style.display = "flex";
        quadroGrafico.style.display = "flex";
    }

    updateSummaryCards(results, inputs);
    updateChart(plotData);
    updateTable(plotData);
}

/**
 * Atualiza os valores e tooltips de todos os cards de resumo.
 * @param {object} results - Resultados dos cálculos.
 * @param {object} inputs - Valores de entrada para os tooltips.
 */
function updateSummaryCards(results, inputs) {
    const { 
        receitaTotal, custoFixo, custoVariavel, custoTotal, lucroBruto, 
        pontoEquilibrioUnidades, margemContribuicaoUnit, custoVariavelUnit,
        comissaoPorUnidade, impostoSobreComissao
    } = results;
    const { 
        precoProduto, quantidadeVendida, aluguel, contas, quantidadeFuncionarios, 
        salarioFuncionario, custoProduto, comissaoPercent, impostoPercent 
    } = inputs;

    // Atualiza os valores dos cards
    document.getElementById('cardReceita').innerText = formatBR(receitaTotal);
    document.getElementById('cardCustoFixo').innerText = formatBR(custoFixo);
    document.getElementById('cardCustoVariavel').innerText = formatBR(custoVariavel);
    document.getElementById('cardCustoTotal').innerText = formatBR(custoTotal);
    document.getElementById('cardLucro').innerText = formatBR(lucroBruto);
    document.getElementById('cardComissaoUnidade').innerText = formatBR(comissaoPorUnidade);
    document.getElementById('cardImpostoSobreComissao').innerText = formatBR(impostoSobreComissao);
    document.getElementById('cardCustoVariavelUnit').innerText = formatBR(custoVariavelUnit);
    document.getElementById('cardMargemContribuicaoUnit').innerText = formatBR(margemContribuicaoUnit);

    // Atualiza o card do Ponto de Equilíbrio (que tem HTML interno)
    const cardPE = document.getElementById('cardPontoEquilibrio');
    if (pontoEquilibrioUnidades > 0 && isFinite(pontoEquilibrioUnidades)) {
        const peCeil = Math.ceil(pontoEquilibrioUnidades);
        cardPE.innerHTML = `<div style="font-size: 1.1em; margin-bottom: 4px;">${peCeil} un</div><div style="font-size: 0.9em; font-weight: normal;">${formatBR(peCeil * precoProduto)}</div>`;
    } else {
        cardPE.innerHTML = `<div style="font-size: 1em;">Inatingível</div><div style="font-size: 0.7em; opacity: 0.8;">(Custo var. ≥ Preço)</div>`;
    }

    // Atualiza o status visual do card de Lucro
    const cardLucroEl = document.getElementById('cardLucro').parentElement;
    const statusLucro = lucroBruto > 0 ? 'positivo' : lucroBruto < 0 ? 'negativo' : 'neutro';
    cardLucroEl.setAttribute('data-status', statusLucro);

    // Define os textos dos tooltips dinamicamente
    const tooltips = {
        receita: `Preço (${formatBR(precoProduto)}) * Qtd (${quantidadeVendida})`,
        custoFixo: `Aluguel (${formatBR(aluguel)}) + Contas (${formatBR(contas)}) + \n` +
                   `(${quantidadeFuncionarios} func. * (${formatBR(salarioFuncionario)} + (${formatBR(salarioFuncionario)} * ${impostoPercent * 100}%)))`,
        custoVariavel: `(Custo Prod. (${formatBR(custoProduto)}) + \n` +
                       `Comissão (${formatBR(precoProduto)} * ${comissaoPercent * 100}%) + \n` +
                       `Imposto s/ Com. ((${formatBR(precoProduto)} * ${comissaoPercent * 100}%) * ${impostoPercent * 100}%)) \n` +
                       `* ${quantidadeVendida} un.`,
        custoTotal: `Custo Fixo (${formatBR(custoFixo)}) \n+ Custo Variável (${formatBR(custoVariavel)})`,
        lucro: `Receita (${formatBR(receitaTotal)}) \n- Custo Total (${formatBR(custoTotal)})`,
        pontoEquilibrio: `Valor Exato: ${pontoEquilibrioUnidades.toFixed(2)} un\nFórmula: Custo Fixo / Margem Contrib. Unit.`,
        comissaoUnidade: `Preço do Produto (${formatBR(precoProduto)}) \n* Percentual de Comissão (${comissaoPercent * 100}%)`,
        impostoSobreComissao: `Comissão por Unidade (${formatBR(comissaoPorUnidade)}) \n* Percentual de Imposto (${impostoPercent * 100}%)`,
        custoVariavelUnit: `Custo do Produto (${formatBR(custoProduto)}) \n+ Comissão por Unidade (${formatBR(comissaoPorUnidade)}) \n+ Imposto s/ Comissão (${formatBR(impostoSobreComissao)})`,
        margemContribuicaoUnit: `Preço do Produto (${formatBR(precoProduto)}) \n- Custo Variável Unit. (${formatBR(custoVariavelUnit)})`
    };
    
    // Aplica os tooltips aos elementos
    for (const [key, value] of Object.entries(tooltips)) {
        const cardId = 'card' + key.charAt(0).toUpperCase() + key.slice(1);
        const element = document.getElementById(cardId);
        if (element) {
            element.parentElement.setAttribute('data-tooltip', value);
        }
    }
}

/**
 * Cria ou atualiza o gráfico principal com os novos dados.
 * @param {object} plotData - Os dados para a plotagem.
 */
function updateChart(plotData) {
    const { valoresX, lucros, receitas, custos, pontoEquilibrioAtual } = plotData;
    const ctx = document.getElementById("graficoPrincipal").getContext("2d");
    const idxPE = valoresX.findIndex(v => v >= pontoEquilibrioAtual);
    const pontoData = valoresX.map((v, i) => i === idxPE ? (graficoAtivo === 0 ? lucros[i] : custos[i]) : null);

    let datasets = [];
    if (graficoAtivo === 0) { // Gráfico de Lucro
        datasets = [
            { label: 'ignore-lucro-fill', data: lucros, fill: { target: 'origin', above: createGradient(ctx, "#2ecc71"), below: 'rgba(0,0,0,0)' }, borderColor: 'transparent', pointRadius: 0, tension: 0.35 },
            { label: 'ignore-prejuizo-fill', data: lucros, fill: { target: 'origin', above: 'rgba(0,0,0,0)', below: createGradient(ctx, "#e74c3c") }, borderColor: 'transparent', pointRadius: 0, tension: 0.35 },
            { label: "Lucro Bruto", data: lucros, borderColor: "#6c757d", borderWidth: 2.5, fill: false, tension: 0.35, pointRadius: 3 },
            { 
                label: "Ponto de Equilíbrio", 
                data: pontoData, 
                borderColor: "#8e44ad", 
                pointStyle: "circle", 
                pointRadius: 8, 
                backgroundColor: "#8e44ad",
                pointHoverRadius: 12, 
                showLine: false, 
                order: 100 
            },
        ];
    } else { // Gráfico de Receita x Custo
        datasets = [
            { label: "Custo", data: custos, borderColor: "#e67e22", fill: false, tension: 0.35, borderWidth: 2, pointRadius: 2 },
            { label: "Receita", data: receitas, borderColor: "#2980b9", fill: false, tension: 0.35, borderWidth: 2, pointRadius: 2 },
            { label: 'ignore-lucro-area', data: receitas, fill: { target: 0, above: createGradient(ctx, "#2ecc71"), below: 'rgba(0,0,0,0)' }, borderColor: 'transparent', pointRadius: 0, tension: 0.35 },
            { label: 'ignore-prejuizo-area', data: receitas, fill: { target: 0, above: 'rgba(0,0,0,0)', below: createGradient(ctx, "#e74c3c") }, borderColor: 'transparent', pointRadius: 0, tension: 0.35 },
            { 
                label: "Ponto de Equilíbrio", 
                data: pontoData, 
                borderColor: "#8e44ad", 
                pointStyle: "circle", 
                pointRadius: 8, 
                backgroundColor: "#8e44ad",
                pointHoverRadius: 12, 
                showLine: false, 
                order: 100 
            },
        ];
    }

    if (chartPrincipal) chartPrincipal.destroy();
    
    chartPrincipal = new Chart(ctx, {
        type: "line",
        data: { labels: valoresX, datasets },
        options: {
            animation: { duration: 600 },
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "top",
                    labels: { filter: (item) => !item.text.startsWith('ignore-') },
                    onClick: function(e, legendItem, legend) {
                        const chart = legend.chart;
                        const clickedIndex = legendItem.datasetIndex;
                        const isVisible = chart.isDatasetVisible(clickedIndex);
                        chart.setDatasetVisibility(clickedIndex, !isVisible);

                        if (graficoAtivo === 0) {
                            if (legendItem.text === 'Lucro Bruto') {
                                chart.setDatasetVisibility(0, !isVisible);
                                chart.setDatasetVisibility(1, !isVisible);
                            }
                        } else {
                            if (legendItem.text === 'Receita' || legendItem.text === 'Custo') {
                                const receitaVisivel = chart.isDatasetVisible(1);
                                const custoVisivel = chart.isDatasetVisible(0);
                                const mostrarAreas = receitaVisivel && custoVisivel;
                                chart.setDatasetVisibility(2, mostrarAreas);
                                chart.setDatasetVisibility(3, mostrarAreas);
                            }
                        }
                        chart.update();
                    }
                },
                title: { display: true, text: graficoAtivo === 0 ? "Lucro x Quantidade" : "Receita e Custo x Quantidade" },
                tooltip: {
                    mode: "index",
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            const label = context.dataset.label || '';
                            if (label.startsWith('ignore-')) return null;
                            const value = context.parsed.y;
                            return `${label}: ${formatBR(value)}`;
                        },
                        footer: function(tooltipItems) {
                            const chart = tooltipItems[0].chart;
                            const dataIndex = tooltipItems[0].dataIndex;
                            let lucroValor;

                            if (graficoAtivo === 0) {
                                const lucroDataset = chart.data.datasets.find(ds => ds.label === 'Lucro Bruto');
                                if (!lucroDataset) return '';
                                lucroValor = lucroDataset.data[dataIndex];
                            } else {
                                const receitaDataset = chart.data.datasets.find(ds => ds.label === 'Receita');
                                const custoDataset = chart.data.datasets.find(ds => ds.label === 'Custo');
                                if (!receitaDataset || !custoDataset) return '';
                                lucroValor = receitaDataset.data[dataIndex] - custoDataset.data[dataIndex];
                            }
                            if (lucroValor === 0 || lucroValor === undefined) return '';
                            const label = lucroValor > 0 ? 'Lucro:' : 'Prejuízo:';
                            const valorFormatado = formatBR(Math.abs(lucroValor));
                            return `${label} ${valorFormatado}`;
                        }
                    },
                    footerFont: { weight: 'bold' },
                    footerColor: function(context) {
                        const chart = context.chart;
                        const dataIndex = context.tooltip.dataPoints[0]?.dataIndex;
                        if (dataIndex === undefined) return '#6c757d';
                        let lucroValor;
                        if (graficoAtivo === 0) {
                            lucroValor = chart.data.datasets.find(ds => ds.label === 'Lucro Bruto')?.data[dataIndex];
                        } else {
                            const receita = chart.data.datasets.find(ds => ds.label === 'Receita')?.data[dataIndex];
                            const custo = chart.data.datasets.find(ds => ds.label === 'Custo')?.data[dataIndex];
                            if (receita !== undefined && custo !== undefined) lucroValor = receita - custo;
                        }
                        if (lucroValor === undefined) return '#6c757d';
                        return lucroValor >= 0 ? '#27ae60' : '#c0392b';
                    }
                }
            },
            scales: { x: { title: { display: true, text: "Quantidade" } }, y: { title: { display: true, text: "Valor (R$)" } } }
        }
    });
}

/**
 * Atualiza a tabela X/Y com os dados correspondentes ao gráfico ativo.
 * @param {object} plotData - Os dados para a plotagem.
 */
function updateTable(plotData) {
    const { valoresX, lucros, receitas, custos, pontoEquilibrioAtual } = plotData;
    const corpo = document.getElementById("corpoXY");
    const cabecalho = document.getElementById("cabecalhoXY");
    const legenda = document.getElementById("legendaXY");
    let linhas = "";

    if (valoresX.length === 0) {
        corpo.innerHTML = '<tr><td colspan="3">Nenhum dado para exibir.</td></tr>';
        return;
    }

    const peCeil = Math.ceil(pontoEquilibrioAtual);

    if (graficoAtivo === 0) {
        legenda.innerText = "Lucro x Quantidade";
        cabecalho.innerHTML = `<tr><th>Quantidade (X)</th><th>Lucro (Y)</th></tr>`;
        linhas = valoresX.map((x, i) => `<tr class="${x === peCeil ? 'highlightPE' : ''}"><td>${x}</td><td style="color:${lucros[i] >= 0 ? 'green' : 'red'}">${formatBR(lucros[i])}</td></tr>`).join("");
    } else {
        legenda.innerText = "Receita x Custo";
        cabecalho.innerHTML = `<tr><th>Quantidade (X)</th><th>Receita (Y)</th><th>Custo (Y)</th></tr>`;
        linhas = valoresX.map((x, i) => `<tr class="${x === peCeil ? 'highlightPE' : ''}"><td>${x}</td><td style="color:${receitas[i] >= custos[i] ? 'green' : 'red'}">${formatBR(receitas[i])}</td><td style="color:#e67e22">${formatBR(custos[i])}</td></tr>`).join("");
    }
    corpo.innerHTML = linhas;
}

// ==========================================================================
// 6. VALIDAÇÃO DE ENTRADAS
// ==========================================================================

/**
 * Valida todos os campos de entrada e exibe mensagens de erro se necessário.
 * @returns {boolean} Retorna true se todas as entradas forem válidas, senão false.
 */
function validateAllInputs() {
    const errorContainer = document.getElementById('error-container');
    const calcularBtn = document.getElementById('calcular');
    let errors = [];

    INPUT_IDS.forEach(id => {
        const input = document.getElementById(id);
        if (input.value !== '' && parseFloat(input.value) < 0) {
            input.classList.add('input-error');
            const labelText = input.parentElement.textContent.replace(':', '').trim();
            errors.push(`${labelText} não pode ser negativo.`);
        } else {
            input.classList.remove('input-error');
        }
    });

    const preco = parseFloat(document.getElementById('precoProduto').value);
    const custo = parseFloat(document.getElementById('custoProduto').value);
    if (preco < custo) {
        errors.push("O preço de venda não pode ser menor que o custo.");
        document.getElementById('precoProduto').classList.add('input-error');
        document.getElementById('custoProduto').classList.add('input-error');
    }

    if (errors.length > 0) {
        errorContainer.innerHTML = [...new Set(errors)].join('');
        errorContainer.style.display = 'block';
        calcularBtn.disabled = true;
        return false;
    } else {
        errorContainer.style.display = 'none';
        calcularBtn.disabled = false;
        return true;
    }
}

// ==========================================================================
// 7. GESTÃO DE EVENTOS (EVENT LISTENERS)
// ==========================================================================

/**
 * Configura todos os event listeners da aplicação.
 */
function initializeEventListeners() {
    document.getElementById('calcForm').addEventListener('submit', (e) => {
        e.preventDefault();
        runAnalysis();
        if (window.innerWidth <= 920) closeDrawer('drawerInputs');
    });

    INPUT_IDS.forEach(id => {
        document.getElementById(id).addEventListener('input', validateAllInputs);
    });

    document.getElementById('btnAlternarGrafico').addEventListener('click', () => {
        graficoAtivo = 1 - graficoAtivo;
        runAnalysis();
    });

    document.getElementById('drawerBar').addEventListener('click', () => openDrawer('drawerInputs'));
    document.getElementById('closeDrawerBtn').addEventListener('click', () => closeDrawer('drawerInputs'));
    document.getElementById('drawerBarXY').addEventListener('click', () => openDrawer('drawerTabelaXY'));
    document.getElementById('closeDrawerXYBtn').addEventListener('click', () => closeDrawer('drawerTabelaXY'));
}

// ==========================================================================
// 8. FUNCIONALIDADES DOS DRAWERS
// ==========================================================================

/**
 * Abre um drawer adicionando a classe 'open' ao drawer e uma classe ao body.
 * @param {string} drawerId - O ID do elemento do drawer a ser aberto.
 */
function openDrawer(drawerId) {
    document.getElementById(drawerId).classList.add("open");
    
    if (drawerId === 'drawerInputs') {
        document.body.classList.add('drawer-inputs-open');
        document.getElementById(drawerId).querySelector(".drawerContent").style.opacity = "1";
    } else if (drawerId === 'drawerTabelaXY') {
        document.body.classList.add('drawer-table-open');
    }
}

/**
 * Fecha um drawer removendo a classe 'open' do drawer e a classe do body.
 * @param {string} drawerId - O ID do elemento do drawer a ser fechado.
 */
function closeDrawer(drawerId) {
    document.getElementById(drawerId).classList.remove("open");

    if (drawerId === 'drawerInputs') {
        document.body.classList.remove('drawer-inputs-open');
        document.getElementById(drawerId).querySelector(".drawerContent").style.opacity = "0";
    } else if (drawerId === 'drawerTabelaXY') {
        document.body.classList.remove('drawer-table-open');
    }
}

/**
 * Inicializa a funcionalidade de redimensionamento para o drawer da tabela.
 */
function initializeDrawerResizing() {
    const drawerXY = document.getElementById('drawerTabelaXY');
    const handle = document.getElementById('resizeHandleXY');
    let isResizing = false;

    handle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        isResizing = true;
        document.body.classList.add('resizing');
        drawerXY.style.transition = 'none'; 
    });

    document.addEventListener('mousemove', (e) => {
        if (!isResizing) return;
        if (window.innerWidth > 920) {
            let newWidth = window.innerWidth - e.clientX;
            if (newWidth < 250) newWidth = 250;
            if (newWidth > 800) newWidth = 800;
            document.documentElement.style.setProperty('--drawer-width', newWidth + 'px');
        }
    });

    document.addEventListener('mouseup', () => {
        if (isResizing) {
            isResizing = false;
            document.body.classList.remove('resizing');
            drawerXY.style.transition = ''; 
        }
    });
}
