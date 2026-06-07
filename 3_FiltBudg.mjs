

import { DataService } from "./scripts.mjs";
import { AuthService } from "./11_LoggingDef.mjs";
import { localDatabase } from "./scripts.mjs"; 


import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from "./5_Clients.mjs";
import * as Crs from './6_Carriers.mjs';
import * as Agts from './7_Agents.mjs';
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import * as Ppl from './scripts.mjs'; // Importamos el módulo principal para acceso a funciones compartidas 


let budgetChartInstance = null; // Variable de control de la instancia del gráfico



// =========================================================================
//Dashboard Presupuesto - Filtros
// =========================================================================

// -------------------------------------------------------------------
// FUNCIONES AUXILIARES 
// -------------------------------------------------------------------

        export function getRandomBudgetAmount(min, max) {
            return Math.floor(Math.random() * (max - min + 1)) + min;
        }

        /**
         * Rellena un selector HTML con opciones, incluyendo 'Todos' y 'Seleccionar'.
         * @param {string} selectId - El ID del elemento <select>.
         * @param {string[]} options - Array de opciones (ej. nombres de ramos).
         */
        export function fillBudgetSelect(selectId, options) {
            const selectElement = document.getElementById(selectId);
            if (!selectElement) return;

            // Limpiar opciones existentes, si las hay (excepto 'Todos')
            selectElement.innerHTML = ''; 

            // Opciones por defecto
            //selectElement.innerHTML += null;
            
            // Si es el filtro de año, generamos los años explícitamente
            if (selectId === 'budget-filter-year') {
                const currentYear = new Date().getFullYear();
                selectElement.innerHTML += `<option value="${currentYear - 2}">${currentYear - 2}</option>`;
                selectElement.innerHTML += `<option value="${currentYear - 1}">${currentYear - 1}</option>`;
                selectElement.innerHTML += `<option value="${currentYear}" selected>${currentYear}</option>`;
                selectElement.innerHTML += `<option value="${currentYear + 1}">${currentYear + 1}</option>`;
            } else {
                // Para Ramos y Aseguradoras
                options.forEach(option => {
                    // Se asume que DataService.getRamos() y getAseguradoras() devuelven IDs.
                    selectElement.innerHTML += `<option value="${option}">${option}</option>`;
                });
            }
        }

        
// -------------------------------------------------------------------
// FUNCIONES DE LLENADO DE FILTROS
// -------------------------------------------------------------------

        /**
         * Función exclusiva que puebla los filtros de la sección de VISUALIZACIÓN del Presupuesto.
         * NO utiliza funciones auxiliares compartidas.
         */

        export async function populateAllBudgetFilters() {
            try {
                const currentYear = new Date().getFullYear();
                const yearOptions = [];
                
                // Generar 3 años (actual y dos siguientes)
                for (let i = 0; i < 4; i++) {
                    const year = (currentYear-2) + i;
                    yearOptions.push({ value: year.toString(), text: year.toString() });
                }

                // --- 1. Llenar el filtro de Año (budget-filter-year) ---
                const yearSelect = document.getElementById('budget-filter-year');
                if (yearSelect) {
                    let htmlOptions = '';
                    yearOptions.forEach(option => {
                        htmlOptions += `<option value="${option.value}">${option.text}</option>`;
                    });
                    yearSelect.innerHTML = htmlOptions;
                    yearSelect.value = currentYear.toString();
                }

                // --- 2. Llenar el filtro de Tipo de Póliza (budget-filter-type) ---
                const typeOptions = [
                    { value: 'Individual', text: 'Individual' },
                    { value: 'Colectiva', text: 'Colectiva' }
                ];
                const typeSelect = document.getElementById('budget-filter-type');
                if (typeSelect) {
                    let htmlOptions = '<option value="Todos">Todos</option>';
                    typeOptions.forEach(option => {
                        htmlOptions += `<option value="${option.value}">${option.text}</option>`;
                    });
                    typeSelect.innerHTML = htmlOptions;
                }

                // --- 3. Llenar el filtro de Ramos (budget-filter-ramo) ---
                const ramos = await DataService.getRamos();
                const ramoOptions = Object.keys(ramos)
                                .sort((a, b) => {
                                    const nameA = ramos[a]?.nombre || ''; 
                                    const nameB = ramos[b]?.nombre || ''; 
                                    return nameA.localeCompare(nameB);
                                })
                                .map(ramoId => ({ 
                                    value: ramoId, 
                                    text: ramos[ramoId]?.nombre || 'Ramo Desconocido'
                                }));
                const ramoSelect = document.getElementById('budget-filter-ramo');
                if (ramoSelect) {
                    let htmlOptions = '<option value="Todos">Todos</option>';
                    ramoOptions.forEach(option => {
                        htmlOptions += `<option value="${option.value}">${option.text}</option>`;
                    });
                    ramoSelect.innerHTML = htmlOptions;
                }

                // --- ⭐️ 3.bis NUEVO: Llenar el filtro de Grupo (budget-filter-group) ⭐️ ---
                // Aprovechamos la llamada a agentes que ya haces más abajo
                const agentes = await DataService.getAgentes();
                const agentesArray = Object.values(agentes);
                
                // Extraer grupos únicos, limpiar espacios y omitir vacíos
                const gruposUnicos = [...new Set(agentesArray.map(a => a.grupo).filter(g => g && g.trim() !== ""))];
                
                const groupSelect = document.getElementById('budget-filter-agrupacion');
                if (groupSelect) {
                    let htmlOptions = '<option value="Todos">Todos</option>';
                    gruposUnicos.sort().forEach(grupo => {
                        htmlOptions += `<option value="${grupo}">${grupo}</option>`;
                    });
                    groupSelect.innerHTML = htmlOptions;
                }

                // --- 4. Llenar el filtro de Aseguradora (budget-filter-insurer) ---
                const insurers = await DataService.getAseguradoras();
                const sortedInsurerIds = Object.keys(insurers).sort((a, b) => insurers[a].nombre.localeCompare(insurers[b].nombre));
                
                const insurerOptions = sortedInsurerIds.map(insurerId => ({
                    value: insurerId, 
                    text: insurers[insurerId].nombre 
                }));  

                const insurerSelect = document.getElementById('budget-filter-insurer');
                if (insurerSelect) {
                    let htmlOptions = '<option value="Todos">Todas</option>';
                    insurerOptions.forEach(option => {
                        htmlOptions += `<option value="${option.value}">${option.text}</option>`;
                    });
                    insurerSelect.innerHTML = htmlOptions;
                }

                // --- 5. Llenar el filtro de Agente (budget-filter-agent) ---
                const sortedAgents = agentesArray.sort((a, b) => a.nombre.localeCompare(b.nombre));
                const agentOptions = sortedAgents.map(a => ({ 
                    value: a.id_agente,
                    text: a.nombre 
                }));

                const agentSelect = document.getElementById('budget-filter-agent');
                if (agentSelect) {
                    let htmlOptions = '<option value="Todos">Todos</option>';
                    agentOptions.forEach(option => {
                        htmlOptions += `<option value="${option.value}">${option.text}</option>`;
                    });
                    agentSelect.innerHTML = htmlOptions;
                }

            } catch (error) {
                console.error("Error al poblar los filtros de presupuesto:", error);
            }
        }

        /**
         * Obtiene los valores de los filtros activos del dashboard de Presupuesto.
         * @returns {object} Un objeto con los filtros activos {year, ramo, insurer, type}.
         */
        export function getBudgetFilters() {
            const filters = {
                // Usamos los IDs que has proporcionado en index.html
                year: document.getElementById("budget-filter-year")?.value || new Date().getFullYear().toString(), 
                ramo: document.getElementById("budget-filter-ramo")?.value || 'Todos',
                insurer: document.getElementById("budget-filter-insurer")?.value || 'Todos',
                type: document.getElementById("budget-filter-type")?.value || 'Todos',
                agent: document.getElementById("budget-filter-agent")?.value || 'Todos',
                group: document.getElementById("budget-filter-agrupacion")?.value || 'Todos'
            };
            
            // Si el valor es 'Seleccionar', lo tratamos como 'Todos'
            if (filters.ramo === 'Seleccionar') filters.ramo = 'Todos';
            if (filters.insurer === 'Seleccionar') filters.insurer = 'Todos';
            if (filters.type === 'Seleccionar') filters.type = 'Todos';
            if (filters.year ==='Seleccionar') filters.year=new Date().getFullYear().toString();
            if (filters.agent === 'Seleccionar') filters.agent = 'Todos';
            if (filters.group === 'Seleccionar') filters.group = 'Todos';
            
            console.log("Filtros obtenidos:", filters);
            return filters;
        }

        // scripts.js (Reemplace su función async function refreshBudgetDashboard() con esta)

        export async function refreshBudgetDashboard() {
            try {
                // 1. ⭐️ LÓGICA DE VISIBILIDAD DE FILTROS (GRUPO Y AGENTE) ⭐️
                const user = AuthService.getCurrentUser();
                const budgetAgentFilterElement = document.getElementById('budget-filter-agent');
                const budgetGroupFilterElement = document.getElementById('budget-filter-agrupacion'); 

                // Manejo de visibilidad del AGENTE
                if (budgetAgentFilterElement) {
                    const agentContainer = budgetAgentFilterElement.closest('.budget-filter-group');
                    if (agentContainer) {
                        if (user && user.role === 'AGENT') {
                            agentContainer.style.display = 'none';
                            budgetAgentFilterElement.value = user.agentId;
                        } else {
                            agentContainer.style.display = 'block';
                        }
                    }
                }

                // Manejo de visibilidad del GRUPO (Nuevo)
                if (budgetGroupFilterElement) {
                    const groupContainer = budgetGroupFilterElement.closest('.budget-filter-group');
                    if (groupContainer) {
                        if (user && user.role === 'AGENT') {
                            // Si es AGENTE, ocultamos grupo y asignamos su grupo (si lo tenemos en la data)
                            groupContainer.style.display = 'none';
                            const agentes = await DataService.getAgentes();
                            const me = agentes[user.agentId];
                            if (me && me.grupo) budgetGroupFilterElement.value = me.grupo;
                        } else {
                            groupContainer.style.display = 'block';
                        }
                    }
                }

                // 2. Obtener los valores de los filtros (Asegúrate que getBudgetFilters incluya 'group')
                const filters = getBudgetFilters();
                
                // 3. Obtener datos base
                const allBudgets = await DataService.getPresupuestos();
                const allRecibos = await DataService.getRecibos(); 

                // 4. Calculamos la ejecución filtrada incluyendo el filtro de grupo
                // Nota: calculateBudgetExecution debe ser capaz de procesar filters.group
                const executionData = await DataService.calculateBudgetExecution(allRecibos, allBudgets, filters);
                
                // 5. Renderizar
                renderBudgetKpis(executionData);
                renderEjecucionPresupuestoChart(executionData);

                
                Ut.showMessage('success', `Dashboard de Presupuesto actualizado para el año ${filters.year}.`);
                
            } catch (error) {
                console.error("Error al refrescar el dashboard de presupuesto:", error);
                Ut.showMessage('error', 'Error al cargar el presupuesto.');
            }
        }







        export function renderBudgetKpis(data) {
            // Desestructurar todos los datos calculados en DataService (incluyendo las nuevas estimaciones)
            const { 
                totalEjecutado, 
                totalPresupuesto, 
                porcentajeEjecucion, 
                totalComisionRecibida,
                totalComisionAgentes,
                totalPresupuestoComisionRecibida, // Meta estimada Broker
                totalPresupuestoComisionAgentes     // Meta estimada Agentes
            } = data.kpis;

            // --- 1. CAPTURA DE ELEMENTOS DEL DOM ---
            
            // FILA 1: Primas
            const presupuestoEl = document.getElementById('kpi-budget-anual');
            const pagadoEl = document.getElementById('kpi-pagado-prima-anual');
            const porcentajeEl = document.getElementById('kpi-presupuesto-variacion');
            const porcentajeCard = document.getElementById('porcentaje-ejecucion-card');

            // FILA 2: Comisión Recibida (Broker)
            const metaComisionRecibidaEl = document.getElementById('kpi-budget-meta-comision-recibida');
            const comisionRecibidaEl = document.getElementById('kpi-budget-comision-recibida');
            const comisionRecibidaVariacionEl = document.getElementById('kpi-budget-comision-recibida-variacion');
            const comisionRecibidaCard = document.getElementById('comision-recibida-variacion-card');

            // FILA 3: Comisión Agentes
            const metaComisionAgentesEl = document.getElementById('kpi-budget-meta-comision-agentes');
            const comisionAgentesEl = document.getElementById('kpi-budget-comision-agentes');
            const comisionAgentesVariacionEl = document.getElementById('kpi-budget-comision-agentes-variacion');
            const comisionAgentesCard = document.getElementById('comision-agentes-variacion-card');

            // --- 2. CÁLCULO DE PORCENTAJES DE VARIACIÓN / EJECUCIÓN ---

            // Variación de Comisión Recibida (Broker)
            const porcentajeComisionRecibida = totalPresupuestoComisionRecibida > 0
                ? ((totalComisionRecibida / totalPresupuestoComisionRecibida) * 100).toFixed(2)
                : (totalComisionRecibida > 0 ? 100.00 : 0.00).toFixed(2);

            // Variación de Comisión de Agentes (Fuerza de Ventas)
            const porcentajeComisionAgentes = totalPresupuestoComisionAgentes > 0
                ? ((totalComisionAgentes / totalPresupuestoComisionAgentes) * 100).toFixed(2)
                : (totalComisionAgentes > 0 ? 100.00 : 0.00).toFixed(2);

            // --- 3. INYECCIÓN DE TEXTOS EN EL DOM ---

            // RENDERS FILA 1: Primas
            if (presupuestoEl) presupuestoEl.textContent = Ut.formatCurrency(totalPresupuesto);
            if (pagadoEl) pagadoEl.textContent = Ut.formatCurrency(totalEjecutado);
            if (porcentajeEl) porcentajeEl.textContent = `${porcentajeEjecucion}%`;

            // RENDERS FILA 2: Comisión Recibida (Broker)
            if (metaComisionRecibidaEl) metaComisionRecibidaEl.textContent = Ut.formatCurrency(totalPresupuestoComisionRecibida || 0);
            if (comisionRecibidaEl) comisionRecibidaEl.textContent = Ut.formatCurrency(totalComisionRecibida || 0);
            if (comisionRecibidaVariacionEl) comisionRecibidaVariacionEl.textContent = `${porcentajeComisionRecibida}%`;

            // RENDERS FILA 3: Comisión Agentes
            if (metaComisionAgentesEl) metaComisionAgentesEl.textContent = Ut.formatCurrency(totalPresupuestoComisionAgentes || 0);
            if (comisionAgentesEl) comisionAgentesEl.textContent = Ut.formatCurrency(totalComisionAgentes || 0);
            if (comisionAgentesVariacionEl) comisionAgentesVariacionEl.textContent = `${porcentajeComisionAgentes}%`;

            // --- 4. LÓGICA DE COLORES DINÁMICOS (SEMÁFORO FINANCIERO) ---

            // Color Fila 1: Ejecución Primas
            if (porcentajeCard) {
                porcentajeCard.classList.remove('kpi-success', 'kpi-warning', 'kpi-danger');
                const percentage = parseFloat(porcentajeEjecucion);
                if (percentage >= 95) porcentajeCard.classList.add('kpi-success');
                else if (percentage >= 70) porcentajeCard.classList.add('kpi-warning');
                else porcentajeCard.classList.add('kpi-danger');
            }

            // Color Fila 2: Variación Comisión Recibida Broker
            if (comisionRecibidaCard) {
                comisionRecibidaCard.classList.remove('kpi-success', 'kpi-warning', 'kpi-danger');
                const percentageRecv = parseFloat(porcentajeComisionRecibida);
                if (percentageRecv >= 95) comisionRecibidaCard.classList.add('kpi-success');
                else if (percentageRecv >= 70) comisionRecibidaCard.classList.add('kpi-warning');
                else comisionRecibidaCard.classList.add('kpi-danger');
            }

            // Color Fila 3: Variación Comisión Agentes
            if (comisionAgentesCard) {
                comisionAgentesCard.classList.remove('kpi-success', 'kpi-warning', 'kpi-danger');
                const percentageAgnt = parseFloat(porcentajeComisionAgentes);
                // Nota de negocio: En costos, superar el 100% puede ser una alerta, 
                // pero evaluando nivel de ejecución de ventas mantendremos la misma consistencia.
                if (percentageAgnt >= 95) comisionAgentesCard.classList.add('kpi-success');
                else if (percentageAgnt >= 70) comisionAgentesCard.classList.add('kpi-warning');
                else comisionAgentesCard.classList.add('kpi-danger');
            }
        }


        /**
         * Renderiza el gráfico de ejecución de presupuesto vs. real.
         * @param {Object} data - Objeto con los datos de ejecución y presupuesto por mes.
         */
        export function renderEjecucionPresupuestoChart(data) {
            // ⭐️ AJUSTE CLAVE 2: Usar el ID de tu HTML ⭐️
            const ctx = document.getElementById('budgetChart'); 

            if (!ctx) {
                console.error("No se encontró el elemento 'budgetChart' para el gráfico.");
                return;
            }

            if (budgetChartInstance) {
                budgetChartInstance.destroy(); // Destruye la instancia anterior
            }
            
            const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

            budgetChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: meses,
                    datasets: [
                        {
                            label: 'Prima Ejecutada (Pagado)',
                            data: data.executionByMonth, // Asegúrate de que esta propiedad exista en tu objeto 'data'
                            backgroundColor: 'rgba(0, 77, 153, 0.8)',
                            type: 'bar',
                            order: 2,
                            yAxisID: 'y'
                        },
                        {
                            label: 'Presupuesto Anual (Meta)',
                            data: data.budgetByMonth, // Asegúrate de que esta propiedad exista en tu objeto 'data'
                            borderColor: 'rgba(255, 193, 7, 1)',
                            borderWidth: 2,
                            fill: false,
                            type: 'line',
                            order: 1,
                            tension: 0.4,
                            yAxisID: 'y'
                        }
                    ]
                },
                // ... (Opciones de Chart.js)
            });
        }


