

import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from './5_Clients.mjs';
import * as Crs from './6_Carriers.mjs';
import * as Agt from './7_Agents.mjs';
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";
import { AuthService } from "./11_LoggingDef.mjs";
import {CERTIFICATE_COLUMN_MAP} from './scripts.mjs'


import * as Principal from "./scripts.mjs";


let budgetChart; // Variable para el gráfico de presupuesto
let testBudget = []; // Array que contendrá los datos del presupuesto de prueba

let annualBudgetCreated = []; //Variable para crear nuevo presupuesto



//-------------------------Seccion de Inicio para el selectro de estrategia--------------------



        /**
         * Sincroniza toda la UI (Manual y Automática) basándose en el estado del historial.
         */
        export function syncYearBudgetStatus() {
            const yearInput = document.getElementById('annual-budget-year');
            const selectedYear = yearInput ? yearInput.value : null;
            if (!selectedYear) return;

            // 1. LA ÚNICA REGLA: ¿Existe al menos un registro de este año en el historial (Cerrados)?
            const isYearClosed = localDatabase.presupuestosCerrados.some(
                p => p.year.toString() === selectedYear.toString()
            );

            // 2. ACCIÓN SOBRE EL PROCESO AUTOMÁTICO
            const btnAuto = document.getElementById('btn-generate-auto-budget');
            if (btnAuto) {
                btnAuto.disabled = isYearClosed;
                btnAuto.style.opacity = isYearClosed ? "0.5" : "1";
                btnAuto.title = isYearClosed ? `El año ${selectedYear} ya está cerrado.` : "Generar carga automática.";
            }

            // 3. ACCIÓN SOBRE EL FORMULARIO MANUAL (Bloqueo de inputs)
            const manualFields = document.querySelectorAll('#manual-budget-form-container input, #manual-budget-form-container select, #btn-save-segment');
            manualFields.forEach(field => {
                field.disabled = isYearClosed;
            });

            // 4. AVISO VISUAL AL USUARIO
            const lockNotice = document.getElementById('budget-lock-notice');
            if (lockNotice) {
                lockNotice.hidden = !isYearClosed;
                if (isYearClosed) {
                    lockNotice.innerHTML = `
                        <div class="alert-lock">
                            <i class="fas fa-lock"></i> 
                            <strong>Presupuesto ${selectedYear} Cerrado:</strong> 
                            Use "Reabrir" en el historial para modificar.
                        </div>`;
                }
            }

            console.log(`🔐 Control de Acceso: Año ${selectedYear} está ${isYearClosed ? 'CERRADO' : 'ABIERTO'}`);
        }

        //------------------Listener Principal de Presupuesto-------------------------------
        export function setupBudgetStrategyEventListeners() {
            console.log("--- 🖱️ Configurando Listeners de Estrategia ---");

            // 1. RECURSOS Y SELECTORES GLOBALES
            const fmt = (num) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
            const lobby = document.getElementById('budget-strategy-selector');
            const suggestedView = document.getElementById('annual-suggested-budget-creating');
            
            // Identificamos los botones críticos de la vista sugerida
            const btnGenerarBase = document.getElementById('bsg-btn-generate'); // Botón principal azul
            const btnSaveFinal = document.getElementById('btn-save-final-budget'); // Botón de guardado verde
            const infoDisplay = document.getElementById('audit-diff-badge');

            // 2. NAVEGACIÓN: TARJETA MANUAL
            const cardManual = document.getElementById('card-strategy-manual');
            if (cardManual) cardManual.onclick = () => showManualStrategy();

            // 3. NAVEGACIÓN: TARJETA SUGERIDA (Dashboard)
            const cardSuggested = document.getElementById('card-strategy-suggested');
            if (cardSuggested) {
                cardSuggested.onclick = () => {
                    if (lobby && suggestedView) {
                        lobby.style.display = 'none';
                        suggestedView.style.display = 'block';

                        // Sincronización inicial
                        if (typeof syncYearBudgetStatus === 'function') syncYearBudgetStatus();

                        // Ocultar zona de acción final hasta que se genere algo
                        const finalZone = document.getElementById('bsg-final-action-zone');
                        if (finalZone) finalZone.style.display = "none";

                        // VALIDACIÓN DE EXISTENCIA (GAB)
                        const control = gab_verificarExistenciaPresupuestoSiguiente();

                        if (control.confirmar) {
                            console.warn(`🚫 Bloqueo Preventivo: Presupuesto ${control.año} ya existe.`);
                            
                            // Bloquear Botón Generar
                            if (btnGenerarBase) {
                                btnGenerarBase.disabled = true;
                                btnGenerarBase.classList.replace('btn-primary', 'btn-secondary');
                                btnGenerarBase.innerText = `Presupuesto ${control.año} ya existe`;
                            }

                            // Bloquear Botón de Guardado Final
                            if (btnSaveFinal) {
                                btnSaveFinal.disabled = true;
                                btnSaveFinal.classList.replace('btn-success', 'btn-secondary');
                                btnSaveFinal.innerHTML = `<i class="fas fa-lock me-2"></i> Año ${control.año} ya Cerrado`;
                            }

                            if (infoDisplay) {
                                infoDisplay.className = "badge rounded-pill bg-info text-dark border";
                                infoDisplay.innerHTML = `Presupuesto encontrado: <strong>$${control.meta.toLocaleString()}</strong>`;
                            }
                        } else {
                            // Estado habilitado (Flujo normal)
                            if (btnGenerarBase) {
                                btnGenerarBase.disabled = false;
                                btnGenerarBase.classList.replace('btn-secondary', 'btn-primary');
                                btnGenerarBase.innerText = "Generar Proyección Sugerida";
                            }
                            if (btnSaveFinal) {
                                btnSaveFinal.disabled = false;
                                btnSaveFinal.classList.replace('btn-secondary', 'btn-success');
                                btnSaveFinal.innerHTML = `<i class="fas fa-save me-2"></i> Guardar Presupuesto Proyectado`;
                            }
                        }
                    }
                };
            }

            // 4. MOTOR DE GENERACIÓN POR CATEGORÍA
            const bsg_ejecutarComparativo = (categoria) => {
                const inputInflacion = document.getElementById('bsg-inflation-input');
                const valorInflacion = inputInflacion ? parseFloat(inputInflacion.value) : 5.0;
                
                const baseData = bsg_prepararDataAuditoria();
                const proyeccion = bsg_generarProyeccionMeta(baseData.segmentosBase, valorInflacion);
                const dataFinalParaAuditoria = bsg_construirPresupuestoFinal(proyeccion);

                bsg_actualizarPanelCifras(proyeccion, dataFinalParaAuditoria);

                const finalZone = document.getElementById('bsg-final-action-zone');
                if (finalZone) {
                    finalZone.style.setProperty("display", "block", "important");
                    finalZone.classList.add('animate__animated', 'animate__fadeInUp');
                }

                // Re-validar bloqueo después de generar (por si el motor habilitó algo por error)
                const control = gab_verificarExistenciaPresupuestoSiguiente();
                if (control.confirmar && btnSaveFinal) {
                    btnSaveFinal.disabled = true;
                    btnSaveFinal.classList.replace('btn-success', 'btn-secondary');
                }

                // Renderizado de tablas según dimensión
                if (categoria === 'ASEGURADOR') bsg_renderizarResumenAseguradorasUI(proyeccion, valorInflacion);
                else if (categoria === 'RAMO') bsg_renderizarTablaRamosUI(bsg_vistaResumidaRamos(proyeccion, valorInflacion), valorInflacion);
                else if (categoria === 'GRUPO') bsg_renderizarTablaGruposUI(bsg_vistaResumidaGrupos(proyeccion, valorInflacion));
            };

            // 5. LISTENERS DE DIMENSIONES (BOTONES AZULES)
            document.getElementById('btn-generate-projection')?.addEventListener('click', () => bsg_ejecutarComparativo('ASEGURADOR'));
            document.getElementById('btn-generate-by-ramo')?.addEventListener('click', () => bsg_ejecutarComparativo('RAMO'));
            document.getElementById('btn-generate-by-group')?.addEventListener('click', () => bsg_ejecutarComparativo('GRUPO'));

            // 6. ACCIÓN DE GUARDADO FINAL (BOTÓN VERDE)
            if (btnSaveFinal) {
                btnSaveFinal.onclick = () => {
                    const inputInflacion = document.getElementById('bsg-inflation-input');
                    const inflacion = inputInflacion ? parseFloat(inputInflacion.value) : 5.0;

                    const base = bsg_prepararDataAuditoria();
                    const proyeccion = bsg_generarProyeccionMeta(base.segmentosBase, inflacion);
                    const dataFinal = bsg_construirPresupuestoFinal(proyeccion);

                    if (dataFinal && dataFinal.length > 0) {
                        const añoMeta = dataFinal[0].year;
                        const montoBase = Object.values(proyeccion).reduce((acc, s) => acc + (s.kpis?.primaBase || 0), 0);
                        const montoMetaEsperado = Object.values(proyeccion).reduce((acc, s) => acc + (s.kpis?.primaProyectada || 0), 0);

                        if (!confirm(`¿Confirmas cerrar el presupuesto ${añoMeta}?\nBase: ${fmt(montoBase)}\nMeta: ${fmt(montoMetaEsperado)}`)) return;

                        if (bsg_guardarPresupuestoEnDB(dataFinal)) {
                            const montoEfectivoGuardado = dataFinal.reduce((acc, reg) => acc + (reg.targetAmount || 0), 0);

                            btnSaveFinal.classList.replace('btn-success', 'btn-outline-success');
                            btnSaveFinal.innerHTML = `<i class="fas fa-check"></i> CERRADO: ${fmt(montoEfectivoGuardado)}`;
                            btnSaveFinal.disabled = true;

                            console.group(`✅ Cierre Exitoso ${añoMeta}`);
                            console.log(`Guardado: ${fmt(montoEfectivoGuardado)}`);
                            console.groupEnd();

                            alert(`🎯 Presupuesto ${añoMeta} cerrado con éxito.`);
                            
                            if (typeof syncYearBudgetStatus === 'function') syncYearBudgetStatus(); 
                            if (typeof renderClosedBudgetSummaryTable === 'function') renderClosedBudgetSummaryTable();
                        }
                    } else {
                        alert("⚠️ No hay datos para guardar.");
                    }
                };
            }

            // 7. BOTÓN VOLVER
            const btnBack = document.getElementById('btn-back-from-suggested');
            if (btnBack) {
                btnBack.onclick = () => {
                    if (typeof bsg_resetTotalSeccionPresupuesto === 'function') bsg_resetTotalSeccionPresupuesto();
                    document.getElementById('budget-strategy-selector').style.display = 'block';
                    document.getElementById('annual-suggested-budget-creating').style.display = 'none';
                };
            }


            // 8. NAVEGACIÓN: TARJETA BUDGET CERRADO (Dashboard Informativo)
            const cardClosed = document.getElementById('card-Closed-Budgets-Section');
            const dashboardCerrado = document.getElementById('closed-budget-report-dashboard');

            if (cardClosed) {
                cardClosed.onclick = async () => {
                    if (lobby && dashboardCerrado) {
                        // Intercambio de vistas
                        lobby.style.display = 'none';
                        dashboardCerrado.classList.remove('d-none');
                        dashboardCerrado.style.display = 'block';

                        // Inicialización del Dashboard de BI
                        await initClosedBudgetDashboard();
                    }
                };
            }

        // 8.1 ACCIÓN CRÍTICA: ACTIVACIÓN OFICIAL (Botón Nuevo)
            const btnActivateOfficial = document.getElementById('btn-activate-new-official');
            if (btnActivateOfficial) {
                btnActivateOfficial.onclick = async () => {
                    // Importante: activateNewOfficialBudget debe estar importada o disponible
                    if (typeof activateNewOfficialBudget === 'function') {
                        await activateNewOfficialBudget();
                    } else {
                        console.error("❌ Error: La función activateNewOfficialBudget no está definida.");
                    }
                };
            }


            // 9.Listener para el botón "Volver" del nuevo Dashboard
            const btnBackClosed = document.getElementById('btn-back-to-budget-lobby');
            if (btnBackClosed) {
                btnBackClosed.onclick = () => {
                    dashboardCerrado.style.display = 'none';
                    dashboardCerrado.classList.add('d-none');
                    lobby.style.display = 'block';
                };
            }


        }


        /**
         * Verifica si ya existe un presupuesto cerrado para el año siguiente (Año Actual + 1).
         * Prefijo gab_: General Annual Budget (Transversal a ambas estrategias).
         * @returns {Object} { confirmar: boolean, año: number, meta: number }
         */
        /**
         * Verifica registros para el año entrante (Año Actual + 1).
         * GAB: General Annual Budget.
         */
        export function gab_verificarExistenciaPresupuestoSiguiente() {
            console.log("🔍 [GAB] Iniciando verificación de presupuesto...");

            // 1. Definimos el año objetivo (Ej: 2027)
            const proximoAño = new Date().getFullYear() + 1;
            const proximoAñoStr = proximoAño.toString();
            
            // 2. Acceso a los datos globales
            const presupuestosCerrados = window.data?.presupuestosCerrados || [];
            
            // Usamos let para permitir la asignación del filtro
            let registrosEncontrados = [];

            // 3. Filtrado de registros
            if (presupuestosCerrados.length > 0) {
                registrosEncontrados = presupuestosCerrados.filter(p => p.year === proximoAñoStr);
            }

            // 4. Evaluación de resultados
            if (registrosEncontrados.length > 0) {
                console.log(`📊 [GAB] Se encontraron ${registrosEncontrados.length} registros para el año ${proximoAño}`);
                
                // Sumamos el campo 'targetAmount' de todos los registros (Agentes/Ramos)
                const metaTotal = registrosEncontrados.reduce((acc, curr) => {
                    return acc + (parseFloat(curr.targetAmount) || 0);
                }, 0);

                return {
                    confirmar: true,
                    año: proximoAño,
                    meta: metaTotal
                };
            } else {
                console.log(`📝 [GAB] No hay registros de presupuesto para el año ${proximoAño}.`);
                return {
                    confirmar: false,
                    año: 0,
                    meta: 0
                };
            }
        }


        /**
         * Función para el botón 'Volver' dentro del formulario
         */
        // 10_Budget.mjs

        export function backToLobby() {
            const lobby = document.getElementById('budget-strategy-selector');
            const manualForm = document.getElementById('annual-manual-budget-creating');

            if (lobby && manualForm) {
                // 1. Intercambio de vistas
                manualForm.style.display = 'none';
                lobby.style.display = 'block';

                // 2. Limpieza de cortesía (Opcional pero recomendado)
                // Si quieres que al volver a entrar el formulario esté vacío:
                clearBudgetCreationForm(); 
                
                console.log("⬅️ Regresando al Lobby de Estrategias...");
            } else {
                console.warn("⚠️ No se encontraron los contenedores para navegar al Lobby.");
            }
        }

        export function setupBudgetFlow() {
            const cardManual = document.getElementById('card-strategy-manual');
            const btnBack = document.getElementById('btn-back-to-budget-lobby');

            if (cardManual) {
                // Usamos onclick para evitar acumulaciones de eventos
                cardManual.onclick = () => {
                    showManualStrategy();
                };
            }

            if (btnBack) {
                btnBack.onclick = () => {
                    backToLobby();
                };
            }
        }

        export function initManualBudgetListeners() {
            // 1. Escuchar cambios en los filtros y comisión para activar el botón
            const fields = [
                'annual-budget-year', 'annual-budget-ramo', 
                'annual-budget-type', 'annual-budget-commission-goal', 'annual-budget-agent'
            ];

            fields.forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.addEventListener('change', checkCreateBudgetSaveConditions);
                    el.addEventListener('input', checkCreateBudgetSaveConditions);
                }
            });

            // 2. Escuchar los 12 meses
            document.querySelectorAll('.monthly-prima-input').forEach(input => {
                input.addEventListener('input', checkCreateBudgetSaveConditions);
            });

            // 3. VINCULAR GUARDADO
            const saveButton = document.getElementById('save-segment-btn');
            if (saveButton) {
                saveButton.onclick = async () => {
                    await handleSaveCreatingBudgetSegment(); 
                };
            }

            // 4. VINCULAR CIERRE FINAL
            const finalizeBtn = document.getElementById('close-annual-budget-btn');
            if (finalizeBtn) {
                finalizeBtn.onclick = async () => {
                    await handleFinalizeAnnualBudget();
                };
            }

            // 5. 🆕 VINCULAR BOTÓN VOLVER (LOBBY)
            // Asegúrate de que el ID en tu HTML sea 'btn-back-to-lobby'
            const backBtn = document.getElementById('btn-back-to-lobby');
            if (backBtn) {
                backBtn.onclick = () => {
                    const hasData = Array.from(document.querySelectorAll('.monthly-prima-input')).some(i => parseFloat(i.value) > 0);
                if (hasData && !confirm("Tienes cambios sin guardar. ¿Seguro que quieres salir?")) return;
                    bsg_resetTotalSeccionPresupuesto();
                    backToLobby();
                };
            }
        };

        export function showManualStrategy() {
            const lobby = document.getElementById('budget-strategy-selector');
            const manualForm = document.getElementById('annual-manual-budget-creating');

            if (lobby && manualForm) {
                lobby.style.display = 'none';
                manualForm.style.display = 'block';

                populateCreateBudgetFilters(); // Tu función de carga de datos
                
                // --- ESTO ES LO QUE FALTA ---
                initManualBudgetListeners(); // Activa los clics y validaciones
                checkCreateBudgetSaveConditions(); // Valida por primera vez
                // -----------------------------
            }
        }

        //-----------------Crear Nuevo Presupuesto Manual------------------------------------
        // scripts.js (COLOCAR ESTA FUNCIÓN AL INICIO DE SUS FUNCIONES AUXILIARES)

        /**
         * Función auxiliar para generar y poblar las opciones de un filtro <select>.
         * @param {string} elementId El ID del elemento <select> a poblar.
         * @param {Array<Object>} optionsArray Un arreglo de objetos { value: string, text: string } para las opciones.
         * @param {string} defaultText El texto para la opción por defecto ("Todos" o "Todas").
         */

        /**
         * ⭐️ FUNCIÓN PRINCIPAL ⭐️
         * Recolecta todos los datos del segmento y lo guarda en la base de datos.
         * Función que se ejecuta al presionar "Guardar Segmento".
         */

        /**
         * @param {HTMLElement} saveButton
         * @returns {Promise<void>}
         */
        // 📍 UBICACIÓN: Tu archivo de controladores para la creación de presupuestos manuales

        export async function handleSaveCreatingBudgetSegment(e) {
            // 0. BLOQUEO DE EVENTO (Evita el doble disparo si es un submit)
            if (e && typeof e.preventDefault === 'function') e.preventDefault(); 
            
            const saveButton = document.getElementById('save-segment-btn');
            if (saveButton && saveButton.disabled) return;

            // 1. RECOLECCIÓN DE DATOS
            const year = document.getElementById('annual-budget-year').value;
            const ramoId = document.getElementById('annual-budget-ramo').value;
            const type = document.getElementById('annual-budget-type').value; 
            const insurerId = document.getElementById('annual-budget-insurer').value;
            const agentId = document.getElementById('annual-budget-agent').value;
            const group = document.getElementById('annual-budget-group').value || "Sin Grupo";

            // 1.1 VALIDACIÓN DE SEGURIDAD (Previene registros vacíos)
            if (!year || !ramoId || !type || ramoId === "" || type === "") {
                console.warn("⚠️ Intento de guardado abortado: formulario vacío.");
                return; 
            }

            // 2. VALIDACIÓN DE AÑO CERRADO
            const listaCerrados = Array.isArray(window.data.presupuestosCerrados) ? window.data.presupuestosCerrados : [];
            if (listaCerrados.some(p => String(p.year) === String(year))) {
                Ut.showMessage('error', `🛑 El presupuesto ${year} ya está cerrado.`);
                return; 
            }

            // 3. GENERACIÓN DE ID Y VERIFICACIÓN DE DUPLICADO
            const uniqueInsurerId = (insurerId === 'Todos' || !insurerId) ? 'ALL' : insurerId;
            const uniqueAgentId = (agentId === 'Todos' || !agentId) ? 'ALL' : agentId;
            
            const segmentId = `${year}-${group}-${ramoId}-${type}-${uniqueInsurerId}-${uniqueAgentId}`; 

            if (localDatabase.stagedSegments[segmentId]) { 
                Ut.showMessage('error', `Ya existe este segmento en la lista.`, 'Segmento Duplicado');
                return; 
            }

            // 4. CÁLCULO DE TOTALES (Evolucionado para almacenar estacionalidad de comisiones)
            const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            
            const monthlyData = {};      // Primas mensuales
            const monthlyComRecv = {};   // Comisión Recibida mensual
            const monthlyComAgnt = {};   // Comisión Agente mensual
            
            let totalPrima = 0;
            let totalComisionRecibida = 0;
            let totalComisionAgente = 0;

            // Extraer tasas de comisión correspondientes antes del bucle
            const commissionPercent = parseFloat(document.getElementById('annual-budget-commission-goal')?.value) || 0;
            const agentCommissionPct = parseFloat(window.data.agentes[agentId]?.agent_paidmentcomision_pct || 0);

            months.forEach(month => {
                const input = document.getElementById(`prima-${month}`);
                const primaMes = input ? parseFloat(input.value) || 0 : 0;
                
                // Asignar Prima Mensual
                monthlyData[month] = primaMes;
                totalPrima += primaMes;

                // 🌟 CALCULO QUIRÚRGICO MENSUAL DE COMISIONES NATIVAS:
                // Comisión Recibida = Prima del Mes * % Meta Comisión
                const comRecvMes = Math.round((primaMes * (commissionPercent / 100)) * 100) / 100;
                monthlyComRecv[month] = comRecvMes;
                totalComisionRecibida += comRecvMes;

                // Comisión Agente = Comisión Recibida del Mes * % Dispersión del Agente
                const comAgntMes = Math.round((comRecvMes * (agentCommissionPct / 100)) * 100) / 100;
                monthlyComAgnt[month] = comAgntMes;
                totalComisionAgente += comAgntMes;
            });

            // Asegurar el redondeo limpio de los acumulados de control
            totalPrima = Math.round(totalPrima * 100) / 100;
            totalComisionRecibida = Math.round(totalComisionRecibida * 100) / 100;
            totalComisionAgente = Math.round(totalComisionAgente * 100) / 100;

            // 5. OBJETO NEW SEGMENT (Estructura simétrica idéntica a la data de prueba)
            const newSegment = {
                id: segmentId, 
                year, 
                grupo: group, 
                ramo: ramoId, 
                type, 
                insurer: (insurerId === 'Todos') ? "NA" : insurerId, 
                agent: (agentId === 'Todos') ? "NA" : agentId,
                
                // Estacionalidad Mensual Unificada
                monthlyTargets: monthlyData,
                monthlyComRecv: monthlyComRecv, // 🌟 NUEVO: Guardado nativo mes a mes
                monthlyComAgnt: monthlyComAgnt, // 🌟 NUEVO: Guardado nativo mes a mes
                
                // Totales Consolidados
                targetAmount: totalPrima,
                targetComRecv: totalComisionRecibida, 
                targetComAgnt: totalComisionAgente,
                
                COMMISSION_RATE: commissionPercent / 100,
                createdAt: new Date().toISOString()
            };

            // 6. OPERACIÓN DE GUARDADO Y LIMPIEZA ATÓMICA
            try {
                await Ut.executeDataOperation(async () => {
                    localDatabase.stagedSegments[segmentId] = newSegment; 
                    return newSegment; 
                });

                // --- LIMPIEZA PREVENTIVA ---
                clearBudgetCreationForm();
                const groupInput = document.getElementById('annual-budget-group');
                if (groupInput) groupInput.value = ""; 

                // Actualización de UI
                await renderBudgetSegmentTable(); 
                await refreshCreateBudgetKpis(); 
                checkCreateBudgetSaveConditions(); 

                Ut.showMessage('success', `Segmento ${type} añadido correctamente con estacionalidad de comisiones.`);

            } catch (error) {
                console.error("Error en handleSaveCreatingBudgetSegment:", error);
                Ut.showMessage('error', 'Error al procesar el guardado del segmento.');
            }
        }

        /**
         * Rellena la tabla con los segmentos de presupuesto guardados.
         */

        export async function renderBudgetSegmentTable() {
            console.log("🔄 Renderizando tabla de segmentos de presupuesto...");
            const segmentTableBody = document.getElementById('annual-budget-segments-table-body');
            if (!segmentTableBody) return;

            // 1. Obtener datos actualizados
            const segments = await DataService.getStagedSegments(); 
            const ramos = await DataService.getRamos();
            const aseguradoras = await DataService.getAseguradoras();
            const agentes = await DataService.getAgentes();

            // 2. Limpiar tabla antes de renderizar
            segmentTableBody.innerHTML = '';
            
            // ⭐️ MEJORA: Lógica de recuperación de año robusta
            const yearInput = document.getElementById('annual-budget-year');
            let currentCreationYear = yearInput?.value;

            // Si el input está vacío pero hay segmentos, tomamos el año del primer segmento disponible
            const allSegments = Object.values(segments);
            if (!currentCreationYear && allSegments.length > 0) {
                currentCreationYear = allSegments[0].year;
                // Opcional: devolver el valor al input para que no se vea vacío
                if (yearInput) yearInput.value = currentCreationYear;
            }

            // Si después de todo no hay año, usamos el actual
            currentCreationYear = currentCreationYear || new Date().getFullYear().toString();

            const filteredSegments = allSegments.filter(segment => String(segment.year) === String(currentCreationYear));
            
            // 3. Construir filas
            filteredSegments.forEach(segment => {

                const ramoName = ramos[segment.ramoId]?.nombre || segment.ramo;

                const insurerName = segment.insurer ? (window.data.aseguradoras[segment.insurer]?.nombre || segment.insurer) : 'Todas';
                const agentName = segment.agent ? (window.data.agentes[segment.agent]?.nombre || segment.agent) : 'Todos';
                const grupoName = segment.grupo || (segment.agent && agentes[segment.agent]?.grupo) || 'Sin Grupo';

                const primaFmt = (segment.targetAmount || 0).toLocaleString('es-MX', { 
                    style: 'currency', 
                    currency: 'MXN', 
                    minimumFractionDigits: 0 
                });

                
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${segment.year}</td>
                    <td>${insurerName}</td>
                    <td class="fw-bold">${grupoName}</td>
                    <td>${agentName}</td>
                    <td>${ramoName}</td>
                    <td>${segment.type}</td>
                    <td class="text-end">${primaFmt}</td>
                    <td>
                        <button class="btn btn-outline-primary edit-segment-btn" data-id="${segment.id}" title="Editar Segmento">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="button-danger button-small delete-segment-btn" data-id="${segment.id}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                `;

                // 1. Listeners para Editar (Corregido)

                const editBtn= row.querySelector('.edit-segment-btn');
                if (editBtn) {
                    editBtn.onclick = () => {
                        handleEditBudgetSegment(segment.id);
                    };
                };

                // 2. Listener para Borrar (Asegúrate de que 'row' y 'segment' estén definidos en el loop)
                const deleteBtn = row.querySelector('.delete-segment-btn');
                if (deleteBtn) {
                    deleteBtn.onclick = () => {
                        // Aquí 'segment' funciona si estás dentro del .forEach((segment) => { ... })
                        deleteBudgetSegment(segment.id); 
                    };
                };

                segmentTableBody.appendChild(row);

            });    


            // 4. Control del botón de cierre (Igual que antes)
            const closeButton = document.getElementById('close-annual-budget-btn');
            if (closeButton) {
                const hasSegments = filteredSegments.length > 0;
                closeButton.disabled = !hasSegments;
                closeButton.className = hasSegments ? 'btn btn-success' : 'btn btn-secondary';
                closeButton.innerHTML = hasSegments ? 
                    '<i class="fas fa-check-double"></i> Cerrar y Finalizar Presupuesto' : 
                    '<i class="fas fa-lock"></i> Cerrar y Finalizar Presupuesto';
            }
        }

        /**
         * Función que puebla los filtros de la sección de CREACIÓN de Presupuesto.
         * Ajustada para buscar el Grupo correctamente aunque la data sea un Array.
         */
        export async function populateCreateBudgetFilters() {
            try {
                // 1. Obtener la data fresca
                const agentesData = await DataService.getAgentes();
                const ramos = await DataService.getRamos();
                const insurers = await DataService.getAseguradoras();

                // Convertimos a Array para asegurar que podemos usar métodos como .find() o .sort()
                const listaAgentes = Object.values(agentesData);

                // 2. Referencias a los elementos del DOM
                const yearSelect = document.getElementById('annual-budget-year');
                const typeSelect = document.getElementById('annual-budget-type');
                const ramoSelect = document.getElementById('annual-budget-ramo');
                const insurerSelect = document.getElementById('annual-budget-insurer');
                const agentSelect = document.getElementById('annual-budget-agent');
                const groupInput = document.getElementById('annual-budget-group');

                // --- A. Llenar Año ---
                if (yearSelect) {
                    const currentYear = new Date().getFullYear()+1;
                    let html = `<option value="">Seleccione Año</option>`;
                    for (let i = 0; i < 3; i++) {
                        const y = currentYear + i;
                        html += `<option value="${y}">${y}</option>`;
                    }
                    yearSelect.innerHTML = html;
                    yearSelect.value = currentYear.toString();
                }

                // --- B. Llenar Agentes y Lógica de Grupo (PUNTO CRÍTICO) ---
                if (agentSelect) {
                    let html = '<option value="">Seleccione Agente</option>';
                    
                    // Ordenar alfabéticamente por nombre
                    const agentesOrdenados = [...listaAgentes].sort((a, b) => 
                        (a.nombre || "").localeCompare(b.nombre || "")
                    );

                    agentesOrdenados.forEach(a => {
                        // Usamos el ID de agente como valor técnico
                        const idValue = a.id_agente || a.id;
                        html += `<option value="${idValue}">${a.nombre}</option>`;
                    });
                    agentSelect.innerHTML = html;

                    // Limpiamos listeners previos clonando el nodo para evitar ejecuciones dobles
                    const newAgentSelect = agentSelect.cloneNode(true);
                    agentSelect.parentNode.replaceChild(newAgentSelect, agentSelect);

                    // Nuevo Listener con búsqueda segura
                    newAgentSelect.addEventListener('change', (e) => {
                        const selectedId = e.target.value;
                        
                        if (selectedId) {
                            // BUSQUEDA SEGURA: Buscamos dentro del array el objeto que coincida con el ID
                            const agenteEncontrado = listaAgentes.find(a => 
                                (a.id_agente === selectedId) || (a.id === selectedId)
                            );

                            if (agenteEncontrado) {
                                const grupoVal = agenteEncontrado.grupo || "Sin Grupo";
                                groupInput.value = grupoVal;
                                console.log(`✅ Agente: ${agenteEncontrado.nombre} | Grupo: ${grupoVal}`);
                            } else {
                                groupInput.value = "";
                                console.warn(`❌ No se encontró el objeto para el ID: ${selectedId}`);
                            }
                        } else {
                            groupInput.value = ""; // Si elige "Seleccione Agente"
                        }
                    });
                }

                // --- C. Llenar Ramos ---
                if (ramoSelect) {
                    let html = '<option value="">Seleccione Ramo</option>';
                    Object.keys(ramos).sort((a,b) => ramos[a].nombre.localeCompare(ramos[b].nombre)).forEach(id => {
                        html += `<option value="${id}">${ramos[id].nombre}</option>`;
                    });
                    ramoSelect.innerHTML = html;
                }

                // --- D. Llenar Aseguradoras ---
                if (insurerSelect) {
                    let html = '<option value="Todos">Todas</option>';
                    Object.keys(insurers).sort((a,b) => insurers[a].nombre.localeCompare(insurers[b].nombre)).forEach(id => {
                        html += `<option value="${id}">${insurers[id].nombre}</option>`;
                    });
                    insurerSelect.innerHTML = html;
                }

                // --- E. Llenar Tipo ---
                if (typeSelect) {
                    typeSelect.innerHTML = `
                        <option value="">Seleccione Tipo</option>
                        <option value="Individual">Individual</option>
                        <option value="Colectiva">Colectiva</option>
                    `;
                }

            } catch (error) {
                console.error("Error completo en populateCreateBudgetFilters:", error);
            }
        }

        export async function deleteBudgetSegment(segmentId) {
            if (confirm(`¿Está seguro que desea eliminar el segmento de presupuesto con ID: ${segmentId}?`)) {
                // Usa la función de Staging
                await DataService.deleteStagedSegment(segmentId); 
                Ut.showMessage('info', `Segmento ${segmentId} eliminado.`);
                await renderBudgetSegmentTable();
                await refreshCreateBudgetKpis(); 
                await FltBg.refreshBudgetDashboard();   
            }
        }


        export function handleEditBudgetSegment(segmentId) {
            console.log("Editando segmento con ID:", segmentId);
            const segment = localDatabase.stagedSegments[segmentId];
            if (!segment) return;

            // 1. Cargar selectores (Año, Ramo, Grupo, etc.)
            document.getElementById('annual-budget-year').value = segment.year;
            document.getElementById('annual-budget-ramo').value = segment.ramo;
            document.getElementById('annual-budget-group').value = segment.grupo;
            document.getElementById('annual-budget-insurer').value = (segment.insurer === "NA") ? "Todos" : segment.insurer;
            document.getElementById('annual-budget-agent').value = (segment.agent === "NA") ? "Todos" : segment.agent;
            document.getElementById('annual-budget-type').value = segment.type;

            // 2. Cargar Comisión
            const commInput = document.getElementById('annual-budget-commission-goal');
            if (commInput) commInput.value = (segment.COMMISSION_RATE * 100).toFixed(2);

            // 3. Cargar los 12 meses de Primas
            const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            months.forEach(m => {
                const input = document.getElementById(`prima-${m}`);
                if (input) input.value = segment.monthlyTargets[m] || 0;
            });

            // 4. ELIMINAR DEL STAGING: 
            // Esto es vital para que al darle "Guardar" de nuevo no detecte un duplicado, 
            // sino que lo trate como un registro nuevo corregido.
            delete localDatabase.stagedSegments[segmentId];


            // 5. REFRESCAR UI
            renderBudgetSegmentTable();
            refreshCreateBudgetKpis();
            
            // Hacemos scroll suave al formulario para que el usuario sepa que ya puede editar
            document.getElementById('annual-budget-ramo').scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            Ut.showMessage('info', 'Datos cargados. Realice los ajustes y presione Guardar.');
        }


        export async function handleFinalizeAnnualBudget() {
            
            const yearToFinalize = document.getElementById('annual-budget-year').value;

            if (!yearToFinalize || yearToFinalize === "") {
                Ut.showMessage('warning', 'Por favor, selecciona el año del presupuesto a finalizar en el filtro Año.');
                return;
            }
            
            // 1. Obtener segmentos del STAGING
            const allStagedSegments = await DataService.getStagedSegments();
            const stagedSegmentsToFinalize = Object.values(allStagedSegments).filter(s => s.year === yearToFinalize);
            
            if (stagedSegmentsToFinalize.length === 0) {
                Ut.showMessage('info', `No hay segmentos en creación para el año ${yearToFinalize}.`);
                return;
            }

            if (!confirm(`⚠️ ATENCIÓN: ¿Está seguro de FINALIZAR el presupuesto ${yearToFinalize}?`)) {
                return;
            }
            
            // --- LÓGICA DE ESTANDARIZACIÓN PLANA ---
            if (!Array.isArray(localDatabase.presupuestosCerrados)) {
                localDatabase.presupuestosCerrados = [];
            }

            stagedSegmentsToFinalize.forEach(segment => {
                const registroEstandar = {
                    ...segment, 
                    fechaCreacion: new Date().toISOString()
                };

                const index = localDatabase.presupuestosCerrados.findIndex(p => p.id === segment.id);
                
                if (index !== -1) {
                    localDatabase.presupuestosCerrados[index] = registroEstandar;
                } else {
                    localDatabase.presupuestosCerrados.push(registroEstandar);
                }

                // IMPORTANTE: Limpiar el staging aquí mismo
                delete localDatabase.stagedSegments[segment.id]; 
            });

            // 3. Persistencia única
            DtMg.saveDataToLocalStorage();

            /** * ⚠️ CRÍTICO: Comenta o revisa esta línea. 
             * Si finalizeBudgetYear tiene la lógica vieja de presupuestosCerrados[year], 
             * te seguirá creando el error de los 2028 espacios.
             */
            // await DataService.finalizeBudgetYear(yearToFinalize, stagedSegmentsToFinalize);
            
            // 4. Limpiar y actualizar la UI
            clearBudgetCreationForm(); 
            checkCreateBudgetSaveConditions(); 
            await renderBudgetSegmentTable(); 
            await FltBg.refreshBudgetDashboard();
            await renderClosedBudgetSummaryTable();
            
            Ut.showMessage('success', `Presupuesto ${yearToFinalize} FINALIZADO correctamente.`);
        }

        /**
         * Verifica si se cumplen las condiciones para habilitar el botón "Guardar Segmento":
         * 1. Año, Ramo y Tipo de Póliza deben estar seleccionados.
         * 2. La suma total de primas mensuales debe ser mayor a 0.
         */

        export function checkCreateBudgetSaveConditions() {
            const saveButton = document.getElementById('save-segment-btn');
            if (!saveButton) return;

            // 1. Obtener valores y limpiar tipos (evitar strings vacíos o NaN)
            const year = document.getElementById('annual-budget-year')?.value;
            const ramo = document.getElementById('annual-budget-ramo')?.value;
            const type = document.getElementById('annual-budget-type')?.value;
            const commRaw = document.getElementById('annual-budget-commission-goal')?.value;
            
            // Convertimos comisión a número de forma segura
            const commValue = parseFloat(commRaw) || 0;

            // 2. Comprobar si los filtros obligatorios están seleccionados con valores lógicos
            const filtersValid = commValue > 0 && 
                                year && year !== "" && 
                                ramo && ramo !== "" && 
                                type && type !== "";

            // 3. Calcular la suma total de primas con precisión decimal
            let totalPrima = 0;
            const monthlyInputs = document.querySelectorAll('.monthly-prima-input'); 
            
            monthlyInputs.forEach(input => {
                // Aseguramos que el valor sea numérico antes de sumar
                const val = parseFloat(input.value) || 0;
                totalPrima += val; 
            });

            // Redondeamos el total a 2 decimales para evitar el error de "0.1 + 0.2 = 0.300000004"
            totalPrima = Math.round(totalPrima * 100) / 100;

            // 4. Determinar si la prima es válida (mayor a 0.00)
            const primaValid = totalPrima > 0;

            // 5. Habilitar o deshabilitar el botón y dar feedback visual (opcional)
            const shouldEnable = filtersValid && primaValid;
            saveButton.disabled = !shouldEnable;

            // Log de auditoría para debug (puedes comentarlo después)
            if (shouldEnable) {
                console.log(`✅ Validación exitosa. Total Prima: ${totalPrima}, Comisión: ${commValue}%`);
            }
        }

        /**
         * Limpia todos los campos del formulario de creación de presupuesto.
         * Resetea los SELECTs a su opción por defecto y los inputs de prima a 0.00.
         */

        export function clearBudgetCreationForm() {
            // 1. Resetear los SELECTs de filtros (Incluimos al Agente que faltaba en tu lista)
            const filters = [
                'annual-budget-year', 
                'annual-budget-ramo', 
                'annual-budget-type', 
                'annual-budget-insurer',
                'annual-budget-agent' // <-- Agregamos el agente
            ];

            filters.forEach(id => {
                const select = document.getElementById(id);
                if (select) {
                    if (id === 'annual-budget-insurer') {
                        select.value = 'Todos';
                    } else {
                        select.value = ''; 
                    }
                }
            });

            // 2. IMPORTANTE: Resetear el input de Grupo (que es readonly)
            const groupInput = document.getElementById('annual-budget-group');
            if (groupInput) {
                groupInput.value = '';
            }

            // 3. Resetear los inputs de prima mensual
            // Nota: Asegúrate de que tus inputs tengan la clase .monthly-prima-input
            document.querySelectorAll('.monthly-prima-input').forEach(input => {
                input.value = '0.00';
            });

            // 4. Resetear el porcentaje de comisión si tienes un input para ello
            const commissionInput = document.getElementById('annual-budget-commission-goal');
            if (commissionInput) {
                commissionInput.value = '';
            }

            // 5. Devolver el foco
            document.getElementById('annual-budget-year')?.focus();
            
            console.log("🧹 Formulario reseteado para el siguiente segmento.");
        }

        /**
         * Calcula y devuelve los KPIs agregados a partir de los segmentos filtrados.
         * @param {Array<Object>} segments - Array de segmentos de presupuesto.
         * @returns {Object} Un objeto con los KPIs calculados.
         */
        /**
         * Calcula KPIs agregados filtrando por el año seleccionado en la UI.
         */
        export function calculateBudgetKpis(segments, selectedYear) {
            let totalPrimaAcumulada = 0;
            let totalComisionObjetivo = 0;
            
            // 1. Filtrar solo los segmentos del año que el usuario está trabajando
            const filteredSegments = segments.filter(s => s.year.toString() === selectedYear.toString());

            if (filteredSegments.length === 0) {
                return { totalPrimaAcumulada: 0, totalComisionObjetivo: 0, segmentCount: 0 };
            }

            filteredSegments.forEach(segment => {
                // Usamos el campo estándar 'targetAmount' o el respaldo 'totalPrima'
                const prima = parseFloat(segment.targetAmount || segment.totalPrima || 0);
                const rate = parseFloat(segment.COMMISSION_RATE || 0);
                const comision = parseFloat(segment.totalComision || (prima * rate) || 0);

                totalPrimaAcumulada += prima;
                totalComisionObjetivo += comision;
            });

            return {
                totalPrimaAcumulada: totalPrimaAcumulada,
                totalComisionObjetivo: totalComisionObjetivo,
                segmentCount: filteredSegments.length
            };
        }


        /**
         * Calcula los KPIs y actualiza los valores del Presupuesto
         * acumulado en la vista de CREACIÓN de Segmento.
         */
    // 📍 UBICACIÓN: Tu archivo de controladores o servicios de la pantalla de creación de presupuestos

        export async function refreshCreateBudgetKpis() {
            try {
                const yearInput = document.getElementById('annual-budget-year');
                const selectedYear = yearInput ? yearInput.value : null;

                if (!selectedYear) {
                    updateKPIsDOM({ totalPrimaAcumulada: 0, totalComisionObjetivo: 0, segmentCount: 0 });
                    return;
                }

                // 1. Obtener Staging (siempre como copia profunda para no alterar la BD real al escribir)
                const stagingData = localDatabase.stagedSegments || {};
                const stagedSegments = Object.values(stagingData).map(seg => ({ ...seg }));

                // 🌟 INTERCEPCIÓN EN TIEMPO REAL 🌟
                // Verificamos si los selectores clave del formulario coinciden con algún ID en staging
                // para inyectarle dinámicamente los cambios de los inputs antes del cálculo matemático.
                const ramoId = document.getElementById('annual-budget-ramo')?.value;
                const type = document.getElementById('annual-budget-type')?.value; 
                const insurerId = document.getElementById('annual-budget-insurer')?.value;
                const agentId = document.getElementById('annual-budget-agent')?.value;
                const group = document.getElementById('annual-budget-group')?.value || "Sin Grupo";

                if (ramoId && type && yearInput) {
                    const uniqueInsurerId = (insurerId === 'Todos' || !insurerId) ? 'ALL' : insurerId;
                    const uniqueAgentId = (agentId === 'Todos' || !agentId) ? 'ALL' : agentId;
                    const activeSegmentId = `${selectedYear}-${group}-${ramoId}-${type}-${uniqueInsurerId}-${uniqueAgentId}`;

                    // Buscamos si el segmento que se está editando o digitando existe en staging o creamos uno virtual
                    let currentActiveSeg = stagedSegments.find(s => s.id === activeSegmentId);
                    
                    // Si no existía en staging (porque es una inserción limpia desde cero), la creamos al vuelo para los KPIs
                    if (!currentActiveSeg) {
                        currentActiveSeg = {
                            id: activeSegmentId,
                            year: selectedYear,
                            grupo: group,
                            ramo: ramoId,
                            type: type,
                            insurer: (insurerId === 'Todos') ? "NA" : insurerId, 
                            agent: (agentId === 'Todos') ? "NA" : agentId,
                            monthlyTargets: {},
                            monthlyComRecv: {},
                            monthlyComAgnt: {}
                        };
                        stagedSegments.push(currentActiveSeg);
                    }

                    // Recolectar lo que el usuario está escribiendo en el formulario en este preciso milisegundo
                    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
                    let liveTotalPrima = 0;
                    let liveTotalComisionRecv = 0;
                    let liveTotalComisionAgnt = 0;

                    const commissionPercent = parseFloat(document.getElementById('annual-budget-commission-goal')?.value) || 0;
                    const agentCommissionPct = parseFloat(window.data.agentes[agentId]?.agent_paidmentcomision_pct || 0);

                    months.forEach(m => {
                        const input = document.getElementById(`prima-${m}`);
                        const primaMes = input ? parseFloat(input.value) || 0 : 0;
                        
                        currentActiveSeg.monthlyTargets[m] = primaMes;
                        liveTotalPrima += primaMes;

                        // Estimar comisiones mensuales al vuelo para alimentar los indicadores
                        const comRecvMes = Math.round((primaMes * (commissionPercent / 100)) * 100) / 100;
                        const comAgntMes = Math.round((comRecvMes * (agentCommissionPct / 100)) * 100) / 100;

                        currentActiveSeg.monthlyComRecv[m] = comRecvMes;
                        currentActiveSeg.monthlyComAgnt[m] = comAgntMes;
                        
                        liveTotalComisionRecv += comRecvMes;
                        liveTotalComisionAgnt += comAgntMes;
                    });

                    // Reasignar los totales calculados en caliente a nuestro objeto espía
                    currentActiveSeg.targetAmount = Math.round(liveTotalPrima * 100) / 100;
                    currentActiveSeg.targetComRecv = Math.round(liveTotalComisionRecv * 100) / 100;
                    currentActiveSeg.targetComAgnt = Math.round(liveTotalComisionAgnt * 100) / 100;
                    currentActiveSeg.COMMISSION_RATE = commissionPercent / 100;
                }

                // 2. 🔥 EL ARREGLO: Forzar que closedSegments sea un Array iterable
                let closedSegments = [];
                if (Array.isArray(localDatabase.presupuestosCerrados)) {
                    closedSegments = localDatabase.presupuestosCerrados;
                } else if (localDatabase.presupuestosCerrados && typeof localDatabase.presupuestosCerrados === 'object') {
                    closedSegments = Object.values(localDatabase.presupuestosCerrados).flatMap(yearNode => 
                        yearNode.segments ? yearNode.segments : []
                    );
                }

                // 3. Unir de forma segura usando nuestra lista de staging modificada en caliente
                const allSegments = [...stagedSegments, ...closedSegments];

                // 4. Calcular filtrando por el año activo
                const kpis = calculateBudgetKpis(allSegments, selectedYear);

                // 5. Pintar en el DOM
                updateKPIsDOM(kpis);

                console.log(`✅ KPIs recalculados en tiempo real para ${selectedYear} (${allSegments.length} segmentos analizados)`);

            } catch (error) {
                console.error("❌ Error en refreshCreateBudgetKpis:", error);
            }
        }


        // Función auxiliar para no repetir código de DOM
        function updateKPIsDOM(kpis) {
            const uiMap = {
                'kpi-prima-total': Ut.formatCurrency(kpis.totalPrimaAcumulada || 0),
                'kpi-comision-objetivo': Ut.formatCurrency(kpis.totalComisionObjetivo || 0),
                'kpi-segmentos-creados': (kpis.segmentCount || 0).toString()
            };

            for (const [id, value] of Object.entries(uiMap)) {
                const el = document.getElementById(id);
                if (el) el.textContent = value;
            }
        }


        // scripts.js (AÑADIR esta nueva función de resumen)

        /**
         * Calcula el resumen de KPIs (Ramos, Aseguradoras, Primas, Comisiones) 
         * para cada año dentro del objeto presupuestosCerrados.
         * @param {object} closedBudgets - localDatabase.presupuestosCerrados
         * @returns {object} Un objeto donde la clave es el año y el valor son los KPIs de resumen.
         */
        /**
         * Procesa el array plano de presupuestos cerrados para generar el resumen por año.
         */
        function calculateClosedBudgetSummary(closedBudgets) {
            const summary = {};

            closedBudgets.forEach(item => {
                const y = item.year;
                if (!summary[y]) {
                    summary[y] = {
                        year: y,
                        segmentosTotal: 0,
                        primaTotal: 0,
                        comisionTotal: 0,
                        ramos: new Set(),
                        insurers: new Set(),
                        grupos: new Set(),
                        agents: new Set()
                    };
                }

                // Incrementamos contadores y sumas
                summary[y].segmentosTotal++;
                summary[y].primaTotal += parseFloat(item.targetAmount || 0);
                summary[y].comisionTotal += parseFloat(item.totalComision || 0);

                // Agregamos a los Sets para contar únicos (evita duplicados)
                if (item.ramo) summary[y].ramos.add(item.ramo);
                if (item.insurer && item.insurer !== 'NA') summary[y].insurers.add(item.insurer);
                if (item.grupo) summary[y].grupos.add(item.grupo);
                if (item.agent && item.agent !== 'NA') summary[y].agents.add(item.agent);
            });

            // Retornamos el formato que tu tabla ya sabe leer
            return Object.values(summary).map(s => ({
                year: s.year,
                segmentosTotal: s.segmentosTotal,
                numRamos: s.ramos.size,
                numAseguradoras: s.insurers.size,
                numGrupos: s.grupos.size,
                numAgentes: s.agents.size,
                primaTotal: s.primaTotal,
                comisionTotal: s.comisionTotal
            }));
        }

        /**
         * Renderiza la tabla de presupuestos anuales cerrados.
         */

        export async function renderClosedBudgetSummaryTable() {
            const container = document.getElementById('closed-budget-summary-container');
            if (!container) return;

            // 1. Obtener y procesar data
            const closedBudgets = await DataService.getPresupuestosCerrados(); 
            const summaryData = calculateClosedBudgetSummary(closedBudgets);
            const yearsArray = summaryData.sort((a, b) => b.year - a.year);

            if (yearsArray.length === 0) {
                container.innerHTML = '<p class="text-info">No hay presupuestos anuales finalizados en el historial.</p>';
                return;
            }

            // 2. Generación del HTML
            let html = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th class="text-center">Año</th>
                            <th class="text-center">Segm.</th>
                            <th class="text-center">Ramos</th>
                            <th class="text-center">Aseg.</th>
                            <th class="text-center">Grupos</th>
                            <th class="text-center">Agentes</th>
                            <th class="text-center">Prima Total</th>
                            <th class="text-center">Comisión</th>
                            <th class="text-center">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            console.log("YearArray: ",yearsArray)
            yearsArray.forEach(data => {
                const yearDisplay = data.year || "0000";

                html += `
                    <tr>
                        <td class="text-center"><strong>${yearDisplay}</strong></td>
                        <td class="text-center">${data.segmentosTotal}</td>
                        <td class="text-center">${data.numRamos}</td>
                        <td class="text-center">${data.numAseguradoras}</td>
                        <td class="text-center">${data.numGrupos}</td>
                        <td class="text-center">${data.numAgentes}</td>
                        
                        <td class="text-center">${Ut.formatCurrency(data.primaTotal)}</td>
                        <td class="text-center">${Ut.formatCurrency(data.comisionTotal)}</td>
                        
                        <td style="display: flex; justify-content: center; align-items: center; gap: 4px; border: none; min-height: 40px; padding: 5px;">
                            <button class="action-btn view-btn btn-action-view" 
                                    title="Ver Detalle" 
                                    data-year="${yearDisplay}" 
                                    style="transform: scale(0.85); padding: 4px 8px;">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="action-btn edit-btn btn-action-edit" 
                                    title="Reabrir/Editar" 
                                    data-year="${yearDisplay}" 
                                    style="transform: scale(0.85); padding: 4px 8px;">
                                <i class="fas fa-edit"></i> 
                            </button>
                            <button class="action-btn delete-btn btn-action-delete" 
                                    title="Eliminar" 
                                    data-year="${yearDisplay}" 
                                    style="transform: scale(0.85); padding: 4px 8px;">
                                <i class="fas fa-trash"></i>
                            </button>
                        </td>
                    </tr>`;






            });

            html += `</tbody></table>`;
            container.innerHTML = html;

            // --- CABLEADO DE EVENTOS ---
            
            // 1. Cableado del OJO (Inspección)
            container.querySelectorAll('.btn-action-view').forEach(btn => {
                btn.onclick = function() {
                    const year = this.getAttribute('data-year');
                    console.log("🔍 Abriendo inspección para el año:", year);
                    
                    if (!year || year === "undefined") {
                        console.error("❌ Error: Año no válido.");
                        return;
                    }

                    // Llamamos a la función que ya gestiona el modal de auditoría
                    viewClosedBudgetDetail(year);
                };
            });

            // 2. Cableado de REABRIR
            container.querySelectorAll('.btn-action-edit').forEach(btn => {
                btn.onclick = function() {
                    const year = this.getAttribute('data-year');
                    if (year) reopenBudgetForEditing(year);
                };
            });

            // 3. Cableado de ELIMINAR
            container.querySelectorAll('.btn-action-delete').forEach(btn => {
                btn.onclick = function() {
                    const year = this.getAttribute('data-year');
                    if (year) deleteClosedBudgetYear(year);
                };
            });
        }



        // Asegúrese de llamar a esta función cuando se cargue la vista de presupuesto.
        // Por ejemplo, dentro de 'initBudgetView()' o al cambiar de pestaña:
        // renderClosedBudgetSummaryTable();
        /**
         * Muestra el detalle de todos los segmentos de un año cerrado.
         * @param {string} year - El año del presupuesto cerrado a detallar.
         */

        export async function viewClosedBudgetDetail(year) {
            const container = document.getElementById('modal-details-body');
            const modal = document.getElementById('modal-view-budget');

            if (!container) return;
            container.innerHTML = ''; // Limpieza preventiva

            const allRecords = await DataService.getPresupuestosCerrados();
            
            // 1. Filtramos por el año solicitado
            const yearRecords = allRecords.filter(r => r.year.toString() === year.toString());

            if (yearRecords.length === 0) {
                container.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No hay registros para el año seleccionado.</td></tr>';
            } else {
                // 2. Agrupamos (Pivot) para consolidar los 12 meses en una sola fila por segmento
                const pivot = yearRecords.reduce((acc, curr) => {
                    // Construimos el ID de segmento para usarlo como llave de agrupación y orden
                    //const segmentId = `${curr.year}-${curr.grupo}-${curr.insurer}-${curr.ramo}-${curr.agent}`;
                    const segmentId = `${curr.year}-${curr.grupo}-${curr.ramo}-${curr.type}-${curr.insurer}-${curr.agent}`;
                    
                    if (!acc[segmentId]) {
                        acc[segmentId] = { 
                            ...curr, 
                            totalAnual: 0, 
                            segmentId: segmentId // Guardamos el ID para el sorteo
                        };
                    }
                    acc[segmentId].totalAnual += parseFloat(curr.targetAmount || 0);
                    return acc;
                }, {});

                // 3. 🔥 ORDENAMIENTO POR ID (Alfabético de Segmento)
                const sortedSegments = Object.values(pivot).sort((a, b) => 
                    a.segmentId.localeCompare(b.segmentId)
                );

                // 4. Renderizado de la tabla ordenada
                container.innerHTML = sortedSegments.map(row => {
                    const nombreAseguradora = window.data.aseguradoras[row.insurer]?.nombre || row.insurer;
                    const nombreAgente = window.data.agentes[row.agent]?.nombre || row.agent;
                    //console.log("Renderizando fila para segmento:", row.segmentId, "Aseguradora:", nombreAseguradora, "Agente:", nombreAgente);
                    return `
                        <tr title="ID Segmento: ${row.segmentId}">
                            <td><span class="badge-grupo">${row.grupo}</span></td>
                            <td><strong>${row.ramo}</strong></td>
                            <td><strong>${row.type}</strong></td>
                            <td><strong>${nombreAseguradora}</strong></td>
                            <td><strong>${nombreAgente}</strong></td>
                            <td class="text-end"><strong>${Ut.formatCurrency(row.totalAnual)}</strong></td>
                            <td style="display: flex; justify-content: center; align-items: center; border: none;">
                                <button class="action-btn view-btn btn-inspect-row" 
                                        data-id="${row.segmentId}"
                                        title="Inspeccionar Meses">
                                    <i class="fas fa-eye"></i>
                                </button>
                            </td>
                        </tr>
                    `;
                }).join('');

                // 5. Cableado de eventos para el botón de inspección (EYE)

                container.querySelectorAll('.btn-inspect-row').forEach(btn => {
                    btn.onclick = async () => {
                        const id = btn.getAttribute('data-id');

                        // 1. Obtenemos los registros cerrados (o staged si es el caso)
                        const allRecords = await DataService.getPresupuestosCerrados();
                        
                        // 2. Buscamos el registro específico que coincide con el botón
                        // (Ajusta la lógica de filtrado si necesitas comparar más campos como Ramo)
                        console.log("Buscando registro para inspección con ID:", id);
                        console.log("Total registros disponibles para búsqueda:", allRecords);
                        const registroEncontrado = allRecords.find(r => 
                            String(r.id) === String(id)
                        );

                        if (registroEncontrado) {
                            // 3. ¡DISPARAMOS LA VENTANA FLOTANTE AMIGABLE!
                            gab_abrirInspeccionFlotante(registroEncontrado);
                        } else {
                            Ut.showMessage('error', 'No se encontraron datos para este registro.');
                        }
                    };

                });

            }

            if (modal) modal.style.display = 'block';
        }


        /**
         * Función que se ejecuta al presionar el ojo de inspección
         */

        /**
         * Abre la ventana flotante de inspección con metadatos y desglose mensual.
         * @param {Object} registro - Objeto consolidado del segmento.
         */
        export function gab_abrirInspeccionFlotante(registro) {
            const windowEl = document.getElementById('floating-inspection-window');
            const headerInfo = document.getElementById('inspection-header-info');
            const body = document.getElementById('inspection-table-body');
            const totalDisplay = document.getElementById('inspection-total-sum');
            const statusTag = document.getElementById('inspection-status-tag');

            if (!windowEl || !registro) return;

            // 1. Inyectar Ficha Técnica (Metadatos)
            if (headerInfo) {
                headerInfo.innerHTML = `
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                        <div><b style="color:#2c3e50">AÑO:</b> ${registro.year}</div>
                        <div><b style="color:#2c3e50">GRUPO:</b> ${registro.grupo || 'Sin Grupo'}</div>
                        <div><b style="color:#2c3e50">RAMO:</b> ${registro.ramo}</div>
                        <div><b style="color:#2c3e50">TIPO:</b> ${registro.type || 'N/A'}</div>
                        <div style="grid-column: span 2;"><b style="color:#2c3e50">ASEGURADORA:</b> ${window.data.aseguradoras[registro.insurer]?.nombre || 'Desconocida'}</div>
                        <div style="grid-column: span 2;"><b style="color:#2c3e50">AGENTE:</b> ${window.data.agentes[registro.agent]?.nombre || 'Desconocido'}</div>
                        <div style="grid-column: span 2;"><b style="color:#2c3e50">Id Segmento:</b> ${registro.id || 'Desconocido'}</div>
                        </div>
                `;
            }

            // 2. Procesar Tabla Mensual
            const mapaMeses = [
                { k: 'jan', n: 'Enero' }, { k: 'feb', n: 'Febrero' }, { k: 'mar', n: 'Marzo' },
                { k: 'apr', n: 'Abril' }, { k: 'may', n: 'Mayo' }, { k: 'jun', n: 'Junio' },
                { k: 'jul', n: 'Julio' }, { k: 'aug', n: 'Agosto' }, { k: 'sep', n: 'Septiembre' },
                { k: 'oct', n: 'Octubre' }, { k: 'nov', n: 'Noviembre' }, { k: 'dec', n: 'Diciembre' }
            ];

            let htmlRows = "";
            let sumaCalculada = 0;
            const targets = registro.monthlyTargets || registro.monthlyPrimas || {};

            mapaMeses.forEach(mes => {
                const valor = parseFloat(targets[mes.k] || 0);
                sumaCalculada += valor;
                if (valor > 0) {
                    htmlRows += `
                        <tr style="border-bottom: 1px solid #f8f9fa;">
                            <td style="padding: 10px 20px; color: #555; font-size: 0.85rem;">${mes.n}</td>
                            <td style="padding: 10px 20px; text-align: right; font-weight: 700; color: #2c3e50; font-family: monospace;">
                                ${Ut.formatCurrency(valor)}
                            </td>
                        </tr>`;
                }
            });

            body.innerHTML = htmlRows || '<tr><td colspan="2" class="text-center p-4 text-muted">Sin movimientos registrados</td></tr>';

            // 3. Validación y Semáforo
            const totalFinal = Math.round(sumaCalculada * 100) / 100;
            const metaEsperada = parseFloat(registro.targetAmount || 0);
            totalDisplay.innerText = Ut.formatCurrency(totalFinal);

            if (Math.abs(totalFinal - metaEsperada) < 0.01) {
                statusTag.innerHTML = '<span style="color: #27ae60;"><i class="fas fa-check-circle"></i> SUMA VERIFICADA</span>';
                totalDisplay.style.color = "#1a73e8";
            } else {
                const diff = totalFinal - metaEsperada;
                statusTag.innerHTML = `
                    <span style="color: #e74c3c;">
                        <i class="fas fa-exclamation-triangle"></i> DIFERENCIA: ${Ut.formatCurrency(diff)}
                    </span>`;
                totalDisplay.style.color = "#e74c3c";
            }

            // 4. Mostrar y cerrar con clic fuera
            windowEl.style.display = 'flex';
            windowEl.onclick = (e) => { if (e.target === windowEl) windowEl.style.display = 'none'; };
        }


        /**
         * Elimina un año completo del historial de presupuestos cerrados.
         * Ahora usa Ut.executeDataOperation para centralizar la persistencia.
         * @param {string} year - El año a eliminar.
         */

        // ACCIÓN: ELIMINAR
        export async function deleteClosedBudgetYear(year) {
            if (!confirm(`⚠️ ¿Está seguro de eliminar TODO el historial del año ${year}? Esta acción es definitiva.`)) return;

            try {
                const yearStr = year.toString();

                await Ut.executeDataOperation(async () => {
                    // 1. Filtrado del Array Plano
                    const initialCount = localDatabase.presupuestosCerrados.length;
                    
                    localDatabase.presupuestosCerrados = localDatabase.presupuestosCerrados.filter(
                        p => p.year.toString() !== yearStr
                    );

                    const finalCount = localDatabase.presupuestosCerrados.length;
                    console.log(`🗑️ Se eliminaron ${initialCount - finalCount} registros del año ${yearStr}`);

                    // 2. Guardar en LocalStorage
                    DtMg.saveDataToLocalStorage();
                    return true;
                });

                // 3. REFRESCAR TABLA DE HISTORIAL
                await renderClosedBudgetSummaryTable(); 
                
                // 4. 🔥 REFRESCAR KPIs (Crucial para que vuelvan a 0 si el año ya no existe)
                // Usamos la función que ya ajustamos antes para que lea el estado actual
                await refreshCreateBudgetKpis(); 

                Ut.showMessage('danger', `Presupuesto del año ${year} eliminado del historial.`);

            } catch (error) {
                console.error("❌ Error al eliminar presupuesto:", error);
                Ut.showMessage('error', 'No se pudo eliminar el presupuesto del historial.');
            }
        }

                // ACCIÓN: REABRIR
        export async function reopenBudgetForEditing(year) {
            console.log("🚀 Iniciando reapertura para el año:", year);

            // 1. Confirmación de seguridad
            if (!confirm(`¿Reabrir presupuesto ${year}? Los datos del historial volverán a la tabla de edición superior.`)) return;

            try {
                // 2. Obtener los datos actuales del historial (Array Plano)
                const closedBudgets = await DataService.getPresupuestosCerrados();
                
                // 3. Filtrar los segmentos que pertenecen a ese año
                const segmentsToMove = closedBudgets.filter(s => s.year === year.toString());

                if (segmentsToMove.length === 0) {
                    throw new Error(`No se encontraron datos para el año ${year} en el historial.`);
                }

                // 4. MOVER AL STAGING (Regresamos los objetos al área de trabajo)
                if (!localDatabase.stagedSegments) localDatabase.stagedSegments = {};

                segmentsToMove.forEach(segment => {
                    // Usamos el ID original para que al volver a guardar, el sistema sepa qué sobreescribir
                    localDatabase.stagedSegments[segment.id] = {
                        ...segment,
                        reabiertoEn: new Date().toISOString() // Traza de auditoría
                    };
                });

                // 5. ELIMINAR DEL HISTORIAL (Opcional pero recomendado para evitar duplicidad)
                // Quitamos esos segmentos del array plano mientras se editan
                localDatabase.presupuestosCerrados = closedBudgets.filter(s => s.year !== year.toString());

                // 6. Persistencia inmediata
                DtMg.saveDataToLocalStorage();
                console.log(`✅ ${segmentsToMove.length} segmentos movidos a localDatabase.stagedSegments`);

                // 7. Sincronizar UI: Actualizamos el selector de año para que la tabla filtre bien
                const yearInput = document.getElementById('annual-budget-year');
                if (yearInput) {
                    yearInput.value = year;
                }

                // 8. Refrescar las tablas
                await renderBudgetSegmentTable(); // Ahora mostrará los datos en la parte superior
                await renderClosedBudgetSummaryTable(); // La fila del historial desaparecerá temporalmente
                
                Ut.showMessage('success', `Presupuesto ${year} reabierto. Puede editar los valores en la tabla superior.`);
                
                // 9. Scroll suave al área de edición para mejorar la UX
                const target = document.getElementById('annual-manual-budget-creating');
                if (target) target.scrollIntoView({ behavior: 'smooth' });

            } catch (error) {
                console.error("❌ Error en reapertura:", error);
                Ut.showMessage('error', error.message);
            }
        }


//--------------------Etapa de creacion de presupuesto sugerido-----------------------
//---------------Modelo Estadistico para Presupuestos Anuales Sugerido-------------------

/**
 * ============================================================
 * MÓDULO: 10_Budget.mjs (Sistema de Presupuesto Sugerido - BSG)
 * ============================================================
 */


        /**
         * PASO 1 y 2: bsg_procesarFlujoRecibos
         * Objetivo: Calcular el presupuesto basado en la emisión de recibos por año.
         * Regla 10: Solo recibos de pólizas vigentes y pagados (recibo_estatus).
         */

        export function bsg_prepararDataAuditoria() {
            const polizas = Object.values(window.data.polizas || {});
            
            // NOTA: El año base se define por la fecha del último movimiento de recibo
            const añosConMovimiento = [...new Set(polizas
                .filter(p => p.fecha_estatus_recibo)
                .map(p => new Date(p.fecha_estatus_recibo).getFullYear())
            )].sort((a, b) => b - a);

            const anioBase = añosConMovimiento[0]; // 2026
            const anioAnterior = anioBase - 1;    // 2025
            const anioObjetivo = anioBase + 1;    // 2027

            const segmentosBase = {};
            const mapaHistorico = {}; 

            polizas.forEach(p => {
                if (!p.fecha_estatus_recibo || p.recibo_estatus !== 'Pagado') return;
                
                const fechaRecibo = new Date(p.fecha_estatus_recibo);
                const anioR = fechaRecibo.getFullYear();
                const grupo = p.grupo || "General-1";
                const idSeg = `${grupo}-${p.id_agente}-${p.id_aseguradora}-${p.ramo}-${p.tipo_poliza}`;

                // 1. Registro de Huella Histórica
                if (!mapaHistorico[idSeg]) {
                    mapaHistorico[idSeg] = { [anioAnterior]: new Set(), [anioBase]: new Set(), primaAnterior: 0 };
                }
                
                if (anioR === anioAnterior) {
                    mapaHistorico[idSeg][anioAnterior].add(p.id_poliza);
                    mapaHistorico[idSeg].primaAnterior += parseFloat(p.prima) || 0;
                }

                // 2. Acumulación del Año Base (Cierre 2026)
                if (anioR === anioBase) {
                    mapaHistorico[idSeg][anioBase].add(p.id_poliza);
                    
                    if (!segmentosBase[idSeg]) {
                        // CAPTURAMOS LA TASA DIRECTAMENTE DE LA PÓLIZA
                        // La convertimos a decimal (ej: 12.56 -> 0.1256)
                        const tasaDecimal = (parseFloat(p.comision_pct) || 0) / 100;

                        segmentosBase[idSeg] = {
                            id: `${anioObjetivo}-${idSeg}`,
                            year: anioObjetivo.toString(),
                            agent: p.id_agente,
                            grupo: grupo,
                            insurer: window.data.aseguradoras[p.id_aseguradora].nombre,
                            insurerid: p.id_aseguradora,
                            ramo: p.ramo,
                            type: p.tipo_poliza,
                            COMMISSION_RATE: tasaDecimal, // <--- Tasa capturada procesada
                            primaTotalBase: 0,
                            comisionTotalBase:0,
                            targetAmount: 0, // Este será el campo que se actualizará con la prima total proyectada
                            targetComRecveived: 0, // Este será el campo que se actualizará con la comisión total proyectada
                            targetComAgnt: 0, // Este será el campo que se actualizará con la comisión total proyectada
                            conteoBase: 0, 
                            distribucionMensual: new Array(12).fill(0)
                        };
                    }
                    const primaRecibo = parseFloat(p.prima) || 0;
                    segmentosBase[idSeg].primaTotalBase += primaRecibo;
                    segmentosBase[idSeg].comisionTotalBase += (primaRecibo* parseFloat(p.comision_pct))/100;
                    segmentosBase[idSeg].distribucionMensual[fechaRecibo.getMonth()] += primaRecibo;
                    segmentosBase[idSeg].targetAmount += primaRecibo;
                    segmentosBase[idSeg].targetComRecveived += (primaRecibo* parseFloat(p.comision_pct))/100;
                    segmentosBase[idSeg].targetComAgnt += primaRecibo* (parseFloat(window.data.agentes[p.id_agente].comision_agente_pct))/100;
                }
            });

            // 3. Cálculo de Tendencias basado en la Huella de Recibos
            Object.keys(segmentosBase).forEach(key => {
                const seg = segmentosBase[key];
                const h = mapaHistorico[key];
                
                const idsAnt = h[anioAnterior];
                const idsBase = h[anioBase];

                seg.conteoBase = idsBase.size; 

                if (idsAnt.size > 0) {
                    console.log("idsAnt:",idsAnt)
                    const persistentes = [...idsAnt].filter(id => idsBase.has(id)).length;
                    
                    seg.tasaPersistencia = persistentes / idsAnt.size;
                    seg.crecimientoPrima = (seg.primaTotalBase / h.primaAnterior) - 1;
                    seg.tasaCrecimientoNuevo = (idsBase.size - persistentes) / idsAnt.size;
                    seg.rateComm_pct = seg.COMMISSION_RATE*100;
                } else {
                    seg.tasaPersistencia = 0.85;
                    seg.crecimientoPrima = 0;
                    seg.tasaCrecimientoNuevo = 0.05;
                }
            });

            console.log("Segmentos Base", Object.keys(segmentosBase).length);
            console.log(segmentosBase);
            return { anioBase, anioObjetivo, segmentosBase };
        }


        /**
         * PASO 2: bsg_calcularTendencias (UNIFICADO)
         * Objetivo: Comparar Año Base vs Año Anterior con persistencia por identidad de póliza.
         * Regla 4: Calcular tendencias con la data que poseemos.
         * Regla 6: Identificar qué pólizas permanecen para proyectar el volumen.
         */
        export function bsg_calcularTendencias(dataBase) {
            const { anioBase, segmentosBase } = dataBase;
            const anioAnterior = anioBase - 1;
            const polizas = Object.values(window.data.polizas || {});

            // NOTA: Mapeamos el inventario del año anterior por segmento para comparar IDs de póliza.
            const inventarioAnterior = {}; // { idSegmento: { nros: Set(), prima: 0 } }

            polizas.forEach(p => {
                // NOTA: Solo consideramos pólizas que estuvieron activas en el ciclo previo.
                if (!p.fecha_inicio || p.estatus !== 'Vigente') return;
                const anioP = new Date(p.fecha_inicio).getFullYear();
                
                if (anioP === anioAnterior) {
                    const idSeg = `${p.grupo}-${p.id_agente}-${p.id_aseguradora}-${p.ramo}-${p.tipo_poliza}`;
                    if (!inventarioAnterior[idSeg]) {
                        inventarioAnterior[idSeg] = { nros: new Set(), prima: 0 };
                    }
                    inventarioAnterior[idSeg].nros.add(p.nro_poliza);
                    inventarioAnterior[idSeg].prima += parseFloat(p.prima) || 0;
                }
            });

            // NOTA: Ahora cruzamos contra el Año Base para obtener persistencia y crecimiento REAL.
            Object.keys(segmentosBase).forEach(key => {
                const seg = segmentosBase[key];
                const pasado = inventarioAnterior[key];

                if (pasado && pasado.nros.size > 0) {
                    // NOTA: AFINAMIENTO - Buscamos cuáles de las pólizas actuales existían el año pasado (Persistencia).
                    const nrosActualesEnEsteSeg = new Set(
                        polizas.filter(p => {
                            const f = new Date(p.fecha_inicio);
                            const idSegP = `${p.grupo}-${p.id_agente}-${p.id_aseguradora}-${p.ramo}-${p.tipo_poliza}`;
                            return f.getFullYear() === anioBase && idSegP === key && p.estatus === 'Vigente';
                        }).map(p => p.nro_poliza)
                    );

                    // Intersección: Pólizas que estaban y siguen estando.
                    const coincidentes = [...pasado.nros].filter(nro => nrosActualesEnEsteSeg.has(nro)).length;

                    // NOTA: Tasa de Persistencia Real (Regla 6).
                    seg.tasaPersistencia = coincidentes / pasado.nros.size;
                    
                    // NOTA: Tasa de Crecimiento de Prima (Regla 5).
                    seg.crecimientoPrima = (seg.primaTotalBase / pasado.prima) - 1;
                    
                    // NOTA: Tasa de Crecimiento de Pólizas Nuevas (Negocio nuevo real).
                    // (Total Actual - Coincidentes) / Total Año Anterior.
                    seg.tasaCrecimientoNuevo = (seg.conteoBase - coincidentes) / pasado.nros.size;

                } else {
                    // NOTA: Si el segmento es nuevo (sin historia en anioAnterior), usamos valores base.
                    seg.tasaPersistencia = 0.85; 
                    seg.crecimientoPrima = 0;
                    seg.tasaCrecimientoNuevo = 0.05;
                }

                console.log(`📈 Tendencia ${key}: Persistencia ${(seg.tasaPersistencia * 100).toFixed(1)}% | Nuevo Negocio ${(seg.tasaCrecimientoNuevo * 100).toFixed(1)}%`);
            });

            return segmentosBase;
        }


        /**
         * PASO 2.2: bsg_auditarResultadosTendencia
         * Objetivo: Visualizar en consola los cálculos de Persistencia y Crecimiento.
         * Regla 9: Generar KPIs simples para ver cómo se desarrolla la data.
         */
        export function bsg_auditarResultadosTendencia() {
            // 1. Ejecutamos los pasos que ya construimos
            const dataBase = bsg_prepararDataAuditoria();
            if (dataBase.error) return console.error("❌ No hay data para auditar");

            const segmentosAuditados = bsg_calcularTendencias(dataBase);

            // 2. Preparamos una tabla limpia para la consola
            const tablaAuditoria = Object.values(segmentosAuditados).map(s => {
                return {
                    "Segmento": `${s.ramo}-${s.type}`,
                    "Agente": s.agent,
                    "Pólizas Act": s.conteoBase,
                    "Prima Act": `$${s.primaTotalBase.toLocaleString()}`,
                    // NOTA: Aquí validamos la persistencia real del Paso 2
                    "Persistencia (%)": (s.tasaPersistencia * 100).toFixed(1) + "%",
                    "Nuevo Negocio (%)": (s.tasaCrecimientoNuevo * 100).toFixed(1) + "%",
                    "Crecimiento Prima (%)": (s.crecimientoPrima * 100).toFixed(1) + "%"
                };
            });

            console.log(`--- 🕵️ AUDITORÍA DE INTELIGENCIA BSG (Base ${dataBase.anioBase}) ---`);
            console.table(tablaAuditoria);
            
            // NOTA: Cálculo Global para validación rápida (Regla 9)
            const totalPrima = Object.values(segmentosAuditados).reduce((a, b) => a + b.primaTotalBase, 0);
            const totalPolizas = Object.values(segmentosAuditados).reduce((a, b) => a + b.conteoBase, 0);
            
            console.log(`📊 KPI TOTAL BASE 2026:`);
            console.log(` > Prima Total: $${totalPrima.toLocaleString('en-US', {minimumFractionDigits:2})}`);
            console.log(` > Total Pólizas: ${totalPolizas}`);
        }


        /**
         * PASO 3: bsg_generarProyeccionMeta
         * Objetivo: Calcular Prima y Pólizas Meta para el año objetivo.
         * Regla 7: Prima Meta = Pólizas Meta * (Ticket Base + Crecimiento + Inflación).
         */
        export function bsg_generarProyeccionMeta(segmentosBase, inflacion = 0) {
            const factorInf = parseFloat(inflacion) / 100;
            const proyeccion = {};

            Object.keys(segmentosBase).forEach(key => {
                const s = segmentosBase[key];

                // 1. TICKET PROMEDIO PROYECTADO (Regla 7)
                const tpBase = s.conteoBase > 0 ? s.primaTotalBase / s.conteoBase : 0;
                // Ticket Futuro = Base * (1 + Crecimiento Prima Histórico + Inflación)
                const tpFuturo = tpBase * (1 + (s.crecimientoPrima || 0) + factorInf);

                // 2. VOLUMEN DE PÓLIZAS PROYECTADO (Regla 6)
                // Pólizas Meta = (Inventario * Persistencia) + Crecimiento de Pólizas Nuevas
                const nPersistentes = s.conteoBase * (s.tasaPersistencia || 0.85);
                const nNuevas = s.conteoBase * (s.tasaCrecimientoNuevo || 0.05);
                let nMetaFutura = Math.ceil(nPersistentes + nNuevas);

                // 3. VALIDACIÓN DE CRECIMIENTO (Regla 5)
                if ((s.tasaCrecimientoNuevo + s.tasaPersistencia) > 1 && nMetaFutura <= s.conteoBase) {
                    nMetaFutura = s.conteoBase + 1;
                }

                proyeccion[key] = {
                    ...s,
                    tpFuturo,
                    nMetaFutura,
                    targetAmount: nMetaFutura * tpFuturo, // El presupuesto final del segmento
                    // Guardamos KPIs para la vista de simulación (Paso 6)
                    kpis: {
                        polizasBase: s.conteoBase,
                        primaBase: s.primaTotalBase,
                        polizasProyectadas: nMetaFutura,
                        primaProyectada: nMetaFutura * tpFuturo
                    }
                };
            });
            console.log("Proyecciones:",proyeccion)
            return proyeccion;
        }

        /**
         * 1. EL MOTOR DE INTELIGENCIA (Ajustado a tu estructura real)
         * Lee window.data.recibos como objeto y usa los nombres de campos de tu DB.
         */

        function bsg_obtenerTendenciaRealDeCartera() {
            const tendenciaGlobal = {}; 
            const rawRecibos = window.data?.recibos || {};
            const recibos = Object.values(rawRecibos); // Convertir objeto a array
            const acumulador = {};

            recibos.forEach(r => {
                // 1. Filtro de estatus según tu consola: 'Pagado'
                if ((r.recibo_estatus || "").toUpperCase() !== 'PAGADO') return;

                const monto = parseFloat(r.recibo_monto || 0);
                const fechaRaw = r.fecha_estatus_recibo || r.fecha_inicio;
                if (!fechaRaw) return;

                const fecha = new Date(fechaRaw);
                if (isNaN(fecha)) return;

                const mes = fecha.getMonth();
                const año = fecha.getFullYear();

                // 2. CREACIÓN DE LLAVE MAESTRA (Debe ser idéntica a la del presupuesto)
                const idAgente = r.id_agente || "NA";
                const grupo = window.data?.agentes?.[idAgente]?.grupo || "General";
                const idAseguradora = r.id_aseguradora || "NA";
                const ramo = r.ramo || "NA";

                const llave = `${grupo}-${idAseguradora}-${ramo}-${idAgente}`.toUpperCase().trim();

                if (!acumulador[llave]) acumulador[llave] = {};
                if (!acumulador[llave][año]) acumulador[llave][año] = new Array(12).fill(0);
                
                acumulador[llave][año][mes] += monto;
            });

            // Calcular promedios
            Object.keys(acumulador).forEach(llave => {
                const añosData = Object.values(acumulador[llave]);
                const curvas = añosData.map(meses => {
                    const total = meses.reduce((a, b) => a + b, 0);
                    return total > 0 ? meses.map(m => m / total) : new Array(12).fill(1/12);
                });

                const promedio = new Array(12).fill(0);
                for (let i = 0; i < 12; i++) {
                    promedio[i] = curvas.reduce((acc, c) => acc + c[i], 0) / curvas.length;
                }
                tendenciaGlobal[llave] = promedio;
            });

            return tendenciaGlobal;
        }



        /**
         * 2. LA INTERFAZ (Sustituye a tu versión vieja de bsg_mensualizarProyeccion)
         * Usa el motor anterior para llenar los inputs de la pantalla incluyendo comisiones nativas.
         */
        export function bsg_mensualizarProyeccion(proyeccion) {
            const mesesKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            const tendenciaMaestra = bsg_obtenerTendenciaRealDeCartera();

            Object.keys(proyeccion).forEach(key => {
                const s = proyeccion[key];
                const montoMeta = s.targetAmount || 0;
                const comisionMetaTotal = s.comisionTotalBase || 0;
                
                // Determinar tasa del agente
                const idAgente = s.agent || "NA";
                const agentPct = parseFloat(window.data?.agentes?.[idAgente]?.agent_paidmentcomision_pct || 0) / 100;
                
                const comisionAgenteTotal = comisionMetaTotal * agentPct;

                const llave = `${s.grupo || 'General'}-${s.insurerid || 'NA'}-${s.ramo || 'NA'}-${idAgente}`;
                const curvaElegida = tendenciaMaestra[llave] || new Array(12).fill(1/12);

                // Inicializar mapas mensuales limpios
                s.monthlyTargets = {};
                s.monthlyComRecv = {};
                s.monthlyComAgnt = {};

                curvaElegida.forEach((peso, i) => {
                    const mesKey = mesesKeys[i];
                    
                    // Distribución estacional
                    s.monthlyTargets[mesKey] = Math.round(montoMeta * peso);
                    s.monthlyComRecv[mesKey] = Math.round((comisionMetaTotal * peso) * 100) / 100;
                    s.monthlyComAgnt[mesKey] = Math.round((comisionAgenteTotal * peso) * 100) / 100;
                });

                // --- Ajuste de redondeo automático para Primas ---
                const agendaSumaPrima = Object.values(s.monthlyTargets).reduce((a, b) => a + b, 0);
                const diffPrima = montoMeta - agendaSumaPrima;
                if (diffPrima !== 0) {
                    const maxMes = mesesKeys.reduce((a, b) => s.monthlyTargets[a] >= s.monthlyTargets[b] ? a : b);
                    s.monthlyTargets[maxMes] += diffPrima;
                }

                // --- Ajuste de redondeo automático para Comisión Recibida ---
                const agendaSumaRecv = Object.values(s.monthlyComRecv).reduce((a, b) => a + b, 0);
                const diffRecv = Math.round((comisionMetaTotal - agendaSumaRecv) * 100) / 100;
                if (diffRecv !== 0) {
                    const maxMes = mesesKeys.reduce((a, b) => s.monthlyComRecv[a] >= s.monthlyComRecv[b] ? a : b);
                    s.monthlyComRecv[maxMes] = Math.round((s.monthlyComRecv[maxMes] + diffRecv) * 100) / 100;
                }

                // --- Ajuste de redondeo automático para Comisión Agente ---
                const agendaSumaAgnt = Object.values(s.monthlyComAgnt).reduce((a, b) => a + b, 0);
                const diffAgnt = Math.round((comisionAgenteTotal - agendaSumaAgnt) * 100) / 100;
                if (diffAgnt !== 0) {
                    const maxMes = mesesKeys.reduce((a, b) => s.monthlyComAgnt[a] >= s.monthlyComAgnt[b] ? a : b);
                    s.monthlyComAgnt[maxMes] = Math.round((s.monthlyComAgnt[maxMes] + diffAgnt) * 100) / 100;
                }
            });

            return proyeccion;
        }

        /**
         * 3. EL FINALIZADOR (Tu función principal de guardado)
         * Asegura que lo que se envía a la DB tiene la misma lógica de tendencia y la estructura mensual nativa.
         */
        export function bsg_construirPresupuestoFinal(proyeccion) {
            console.log("bsg_construirPresupuestoFinal proyeccion", proyeccion);
            const segmentos = Object.values(proyeccion);
            const meses = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            const añoMeta = (new Date().getFullYear() + 1).toString() || "NA";

            const tendenciaMaestra = bsg_obtenerTendenciaRealDeCartera();

            return segmentos.map(s => {
                const totalProyectado = Math.round(s.kpis?.primaProyectada || 0);
                const totalComRecvAnual = Math.round((s.comisionTotalBase || 0) * 100) / 100;
                
                const idAgente = s.agent || "NA";
                const infoAgente = window.data?.agentes?.[idAgente];
                const agentPct = parseFloat(infoAgente?.agent_paidmentcomision_pct || 0) / 100;
                
                const totalComAgntAnual = Math.round((totalComRecvAnual * agentPct) * 100) / 100;
                
                const grupo = infoAgente?.grupo || s.grupo || "General";
                const idAseguradora = s.insurerid || "NA";
                const ramo = s.ramo || "NA";

                const llaveBusqueda = `${grupo}-${idAseguradora}-${ramo}-${idAgente}`.toUpperCase().trim();
                const curva = tendenciaMaestra[llaveBusqueda];
                
                if (!curva) {
                    console.warn(`No se encontró historia para: ${llaveBusqueda}. Usando lineal /12`);
                }

                const curvaFinal = curva || new Array(12).fill(1/12);
                
                // Inicializar las colecciones de almacenamiento mensual nativo
                const monthlyTargets = {};
                const monthlyComRecv = {};
                const monthlyComAgnt = {};

                meses.forEach((m, i) => {
                    const peso = curvaFinal[i];
                    monthlyTargets[m] = Math.round(totalProyectado * peso);
                    monthlyComRecv[m] = Math.round((totalComRecvAnual * peso) * 100) / 100;
                    monthlyComAgnt[m] = Math.round((totalComAgntAnual * peso) * 100) / 100;
                });

                // Ajuste de redondeo de control - Primas
                const sumaPrima = Object.values(monthlyTargets).reduce((a, b) => a + b, 0);
                const diffPrima = totalProyectado - sumaPrima;
                if (diffPrima !== 0) {
                    const maxMes = meses.reduce((a, b) => monthlyTargets[a] >= monthlyTargets[b] ? a : b);
                    monthlyTargets[maxMes] += diffPrima;
                }

                // Ajuste de redondeo de control - Comisión Recibida
                const sumaRecv = Object.values(monthlyComRecv).reduce((a, b) => a + b, 0);
                const diffRecv = Math.round((totalComRecvAnual - sumaRecv) * 100) / 100;
                if (diffRecv !== 0) {
                    const maxMes = meses.reduce((a, b) => monthlyComRecv[a] >= monthlyComRecv[b] ? a : b);
                    monthlyComRecv[maxMes] = Math.round((monthlyComRecv[maxMes] + diffRecv) * 100) / 100;
                }

                // Ajuste de redondeo de control - Comisión Agente
                const sumaAgnt = Object.values(monthlyComAgnt).reduce((a, b) => a + b, 0);
                const diffAgnt = Math.round((totalComAgntAnual - sumaAgnt) * 100) / 100;
                if (diffAgnt !== 0) {
                    const maxMes = meses.reduce((a, b) => monthlyComAgnt[a] >= monthlyComAgnt[b] ? a : b);
                    monthlyComAgnt[maxMes] = Math.round((monthlyComAgnt[maxMes] + diffAgnt) * 100) / 100;
                }

                return {
                    id: `${añoMeta}-${grupo}-${ramo}-${s.type || 'Individual'}-${idAseguradora}-${idAgente}`,
                    COMMISSION_RATE: s.COMMISSION_RATE || 0,
                    year: añoMeta,
                    agent: idAgente,
                    grupo: grupo,
                    insurer: idAseguradora,
                    ramo: ramo,
                    type: s.type || "Individual",
                    totalComision: totalComRecvAnual, // Mantenido por retrocompatibilidad
                    targetAmount: totalProyectado, 
                    monthlyTargets: monthlyTargets,
                    monthlyComRecv: monthlyComRecv,  // 🌟 NUEVO: Estacionalidad nativa sugerida
                    monthlyComAgnt: monthlyComAgnt,  // 🌟 NUEVO: Estacionalidad nativa sugerida
                    targetComRecv: totalComRecvAnual,
                    targetComAgnt: totalComAgntAnual
                };
            });
        }


        /**
         * PASO 5: bsg_analizarBrechaDinamica
         * Objetivo: Comparar ejecución real vs presupuesto cargado sin fijar años.
         * Regla: Dinamismo total. Detecta el año de los recibos y busca su par en presupuestos.
         */
        export function bsg_analizarBrechaDinamica(dataBase, segmentosCalculados) {
            const { anioBase } = dataBase; // Detectado dinámicamente en el Paso 1
            const presupuestosExistentes = window.data.presupuestos || {};
            const reporteBrecha = [];

            // NOTA: Recorremos los segmentos que acabamos de extraer de los recibos reales
            Object.keys(segmentosCalculados).forEach(key => {
                const ejecucion = segmentosCalculados[key];
                
                // NOTA: Construimos el ID de búsqueda dinámicamente usando el anioBase detectado
                // Estructura: "AñoBase-Grupo-Agente-Cia-Ramo-Tipo"
                const idBusqueda = `${anioBase}-${ejecucion.grupo}-${ejecucion.agent}-${ejecucion.insurer}-${ejecucion.ramo}-${ejecucion.type}`;
                
                const pPresupuestado = presupuestosExistentes[idBusqueda];

                if (pPresupuestado) {
                    const metaAnual = pPresupuestado.targetAmount || 0;
                    const realAnual = ejecucion.primaTotalBase || 0;
                    const diferencia = realAnual - metaAnual;
                    const cumplimiento = metaAnual > 0 ? (realAnual / metaAnual) * 100 : 0;

                    reporteBrecha.push({
                        "ID Segmento": key,
                        "Año Auditado": anioBase,
                        "Presupuesto Original": metaAnual,
                        "Ejecución Real": realAnual,
                        "Brecha ($)": diferencia.toFixed(2),
                        "Cumplimiento (%)": cumplimiento.toFixed(1) + "%",
                        "Resultado": cumplimiento >= 100 ? "SUPERADO" : "DEFICITARIO"
                    });
                }
            });

            // NOTA: Si no encuentra coincidencias, no falla, simplemente informa que no hay presupuesto previo.
            if (reporteBrecha.length === 0) {
                console.warn(`⚠️ No se encontraron presupuestos cargados en 'window.data.presupuestos' para el año ${anioBase}.`);
            } else {
                console.log(`📊 Análisis de Desempeño Dinámico (Ciclo ${anioBase}):`);
                console.table(reporteBrecha);
            }

            return reporteBrecha;
        }

        /**
         * PASO 6: Vistas Generales 
         * 
         * VISTA SIMULACION bsg_prepararVistaSimulacion
         * Objetivo: Generar el dataset para la UI de toma de decisiones.
         * Regla 9: KPIs simples: Prima Base, Polizas Base, Prima Proyectada, Polizas Proyectadas.
         */
        export function bsg_prepararVistaSimulacion(inflacion = 5) {
            // 1. Obtenemos la base real de recibos (Paso 1 y 2 unificados)
            const { anioBase, anioObjetivo, segmentosBase } = bsg_prepararDataAuditoria();
            
            // 2. Calculamos la proyección con la inflación deseada (Paso 3)
            const dataProyectada = bsg_generarProyeccionMeta(segmentosBase, inflacion);

            const rows = Object.values(dataProyectada).map(s => {
                const k = s.kpis;
                const variacion = ((k.primaProyectada / k.primaBase) - 1) * 100;

                return {
                    id: s.id,
                    segmento: `${s.agent} | ${s.ramo} (${s.type})`,
                    // KPIs BASE (Lo que pasó)
                    polizasBase: k.polizasBase,
                    primaBase: k.primaBase.toFixed(2),
                    persistencia: (s.tasaPersistencia * 100).toFixed(1) + "%",
                    // KPIs PROYECTADOS (Lo que pasará)
                    polizasProy: k.polizasProyectadas,
                    ticketProy: s.tp2027.toFixed(2),
                    primaProy: k.primaProyectada.toFixed(2),
                    // INDICADOR DE CRECIMIENTO
                    crecimiento: variacion.toFixed(1) + "%",
                    alerta: variacion > 50 || variacion < -20 ? "⚠️ Revisar" : "✅ Normal"
                };
            });

            console.log(`📊 Simulación Lista para ${anioObjetivo} con ${inflacion}% de Inflación.`);
            console.table(rows);
            return rows;
        }


        /**
         * PASO 6.1: bsg_vistaResumidaCompañia (Refactorizada)
         * Objetivo: Comparar lo que realmente entró en 2026 vs lo que el motor propone para 2027.
         * Estado: Sustituye a la anterior bsg_vistaPorAseguradora.
         */
        /**
         * bsg_vistaResumidaCompañia
         * Versión Corregida: Totales unificados y Auditoría de Grupos vía Agente.
         */
        export function bsg_vistaResumidaCompañia(dataProyectada, inflacionReferencia = 5, añoBase = 2026) {
            const resumen = {};
            const listaInsurers = window.data.insurers || [];
            const diccionarioAgentes = window.data.agentes || {}; 
            const añoMeta = añoBase + 1;

            // --- CORRECCIÓN DE DECLARACIÓN DE TOTALES ---
            let tPolsBase = 0;
            let tPrimaBase = 0;
            let tPolsMeta = 0;
            let tPrimaMeta = 0;

            Object.values(dataProyectada).forEach(s => {
                const insurerObj = listaInsurers.find(i => i.id === s.insurer);
                const nombreCia = insurerObj ? insurerObj.name : (s.insurer || "Sin Nombre");
                
                if (!resumen[nombreCia]) {
                    resumen[nombreCia] = {
                        nombre: nombreCia,
                        polsB: 0, primaB: 0, polsM: 0, primaM: 0,
                        ramos: new Set(), agts: new Set(), grps: new Set()
                    };
                }

                const r = resumen[nombreCia];
                r.polsB += s.kpis.polizasBase;
                r.primaB += s.kpis.primaBase;
                r.polsM += s.kpis.polizasProyectadas;
                r.primaM += s.kpis.primaProyectada;
                
                if (s.ramo) r.ramos.add(s.ramo);

                if (s.agent) {
                    r.agts.add(s.agent);
                    // Resolución del grupo a través del objeto del agente
                    const infoAgente = diccionarioAgentes[s.agent];
                    if (infoAgente && infoAgente.grupo) {
                        r.grps.add(infoAgente.grupo);
                    }
                }

                // --- SUMA A TOTALES (Usando nombres exactos) ---
                tPolsBase += s.kpis.polizasBase;
                tPrimaBase += s.kpis.primaBase;
                tPolsMeta += s.kpis.polizasProyectadas;
                tPrimaMeta += s.kpis.primaProyectada;
            });

            const tablaFinal = Object.values(resumen).map(r => {
                const varPct = ((r.primaM / r.primaB) - 1) * 100;
                let status = "✅ OK";
                if (varPct < inflacionReferencia) status = `⚠️ Baja (<${inflacionReferencia}%)`;
                if (varPct > 50) status = "🚩 Crítica (>50%)";

                return {
                    "Aseguradora": r.nombre,
                    "Ramos": r.ramos.size,
                    "Grp / Agt": `${r.grps.size} / ${r.agts.size}`,
                    [`Póls. ${añoBase}`]: r.polsB,
                    [`Real ${añoBase}`]: r.primaB.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                    [`Póls. ${añoMeta}`]: r.polsM,
                    [`Meta ${añoMeta}`]: r.primaM.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                    "Var %": varPct.toFixed(1) + "%",
                    "Análisis": status
                };
            });

            // Ordenar por volumen Meta
            tablaFinal.sort((a, b) => {
                const valB = parseFloat(b[`Meta ${añoMeta}`].replace(/[^0-9.-]+/g,""));
                const valA = parseFloat(a[`Meta ${añoMeta}`].replace(/[^0-9.-]+/g,""));
                return valB - valA;
            });

            // --- FILA DE TOTALES CON VARIABLES CORREGIDAS ---
            tablaFinal.push({
                "Aseguradora": "--- TOTAL GENERAL ---",
                "Ramos": "---",
                "Grp / Agt": "---",
                [`Póls. ${añoBase}`]: tPolsBase,
                [`Real ${añoBase}`]: tPrimaBase.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                [`Póls. ${añoMeta}`]: tPolsMeta,
                [`Meta ${añoMeta}`]: tPrimaMeta.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                "Var %": (((tPrimaMeta / tPrimaBase) - 1) * 100).toFixed(1) + "%",
                "Análisis": "📊"
            });

            return tablaFinal;
        }

        /**
         * bsg_vistaResumidaRamos
         * Versión 2.0: Columnas Cias y Grp/Agt separadas.
         */

        export function bsg_vistaResumidaRamos(dataProyectada, inflacionRef = 5, añoBase = 2026) {
            const resumen = {};
            const diccionarioAgentes = window.data.agentes || {};
            const añoMeta = añoBase + 1;
            
            // Acumuladores Globales
            let tPolsB = 0, tPrimaB = 0, tPolsM = 0, tPrimaM = 0;

            Object.values(dataProyectada).forEach(s => {
                const nombreRamo = s.ramo || "Otros";
                
                if (!resumen[nombreRamo]) {
                    resumen[nombreRamo] = {
                        ramo: nombreRamo,
                        polsB: 0, primaB: 0, polsM: 0, primaM: 0,
                        cias: new Set(), agts: new Set(), grps: new Set()
                    };
                }

                const r = resumen[nombreRamo];
                r.polsB += s.kpis.polizasBase;
                r.primaB += s.kpis.primaBase;
                r.polsM += s.kpis.polizasProyectadas;
                r.primaM += s.kpis.primaProyectada; // <-- CORREGIDO: 'y' en lugar de 'j'
                
                if (s.insurer) r.cias.add(s.insurer);
                if (s.agent) {
                    r.agts.add(s.agent);
                    const infoAgt = diccionarioAgentes[s.agent];
                    if (infoAgt && infoAgt.grupo) r.grps.add(infoAgt.grupo);
                }

                // Sumatoria para la fila TOTAL
                tPolsB += s.kpis.polizasBase;
                tPrimaB += s.kpis.primaBase;
                tPolsM += s.kpis.polizasProyectadas;
                tPrimaM += s.kpis.primaProyectada; // <-- CORREGIDO
            });

            const tablaFinal = Object.values(resumen).map(r => {
                const varPct = ((r.primaM / r.primaB) - 1) * 100;
                let status = "✅ OK";
                if (varPct < inflacionRef) status = `⚠️ Baja (<${inflacionRef}%)`;
                if (varPct > 50) status = "🚩 Crítica (>50%)";

                return {
                    "Ramo": r.ramo,
                    "Cias": r.cias.size,
                    "Grp / Agt": `${r.grps.size} / ${r.agts.size}`,
                    [`Póls. ${añoBase}`]: r.polsB,
                    [`Real ${añoBase}`]: r.primaB.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                    [`Póls. ${añoMeta}`]: r.polsM,
                    [`Meta ${añoMeta}`]: r.primaM.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                    "Var %": varPct.toFixed(2) + "%",
                    "Análisis": status
                };
            });

            // Ordenar de mayor a menor meta
            tablaFinal.sort((a, b) => {
                const valB = parseFloat(b[`Meta ${añoMeta}`].replace(/[^0-9.-]+/g,""));
                const valA = parseFloat(a[`Meta ${añoMeta}`].replace(/[^0-9.-]+/g,""));
                return valB - valA;
            });

            // REINSERCIÓN DE LA FILA DE TOTALES
            tablaFinal.push({
                "Ramo": "--- TOTAL GENERAL ---",
                "Cias": "---",
                "Grp / Agt": "---",
                [`Póls. ${añoBase}`]: tPolsB,
                [`Real ${añoBase}`]: tPrimaB.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                [`Póls. ${añoMeta}`]: tPolsM,
                [`Meta ${añoMeta}`]: tPrimaM.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                "Var %": (((tPrimaM / tPrimaB) - 1) * 100).toFixed(2) + "%",
                "Análisis": "📊"
            });

            return tablaFinal;
        }

        /**
         * bsg_vistaResumidaGrupos
         * Agrupa la proyección meta por la estructura de GRUPOS comercial.
         */
        export function bsg_vistaResumidaGrupos(dataProyectada, inflacionRef = 5, añoBase = 2026) {
            const resumen = {};
            const diccionarioAgentes = window.data.agentes || {};
            const añoMeta = añoBase + 1;
            
            let tPolsB = 0, tPrimaB = 0, tPolsM = 0, tPrimaM = 0;

            Object.values(dataProyectada).forEach(s => {
                // Resolución del Grupo vía Agente
                const infoAgente = diccionarioAgentes[s.agent];
                const nombreGrupo = (infoAgente && infoAgente.grupo) ? infoAgente.grupo : "Sin Grupo Def.";

                if (!resumen[nombreGrupo]) {
                    resumen[nombreGrupo] = {
                        grupo: nombreGrupo,
                        polsB: 0, primaB: 0, polsM: 0, primaM: 0,
                        agts: new Set(), cias: new Set()
                    };
                }

                const r = resumen[nombreGrupo];
                r.polsB += s.kpis.polizasBase;
                r.primaB += s.kpis.primaBase;
                r.polsM += s.kpis.polizasProyectadas;
                r.primaM += s.kpis.primaProyectada;
                
                if (s.agent) r.agts.add(s.agent);
                if (s.insurer) r.cias.add(s.insurer);

                tPolsB += s.kpis.polizasBase;
                tPrimaB += s.kpis.primaBase;
                tPolsM += s.kpis.polizasProyectadas;
                tPrimaM += s.kpis.primaProyectada;
            });

            const tablaFinal = Object.values(resumen).map(r => {
                const varPct = ((r.primaM / r.primaB) - 1) * 100;
                
                let status = "✅ OK";
                if (varPct < inflacionRef) status = `⚠️ Baja (<${inflacionRef}%)`;
                if (varPct > 50) status = "🚩 Crítica (>50%)";

                return {
                    "Grupo Comercial": r.grupo,
                    "Cias": r.cias.size,
                    "Agentes": r.agts.size,
                    [`Póls. ${añoBase}`]: r.polsB,
                    [`Real ${añoBase}`]: r.primaB.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                    [`Póls. ${añoMeta}`]: r.polsM,
                    [`Meta ${añoMeta}`]: r.primaM.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                    "Var %": varPct.toFixed(2) + "%",
                    "Análisis": status
                };
            });

            // Ordenar por volumen de Meta
            tablaFinal.sort((a, b) => {
                const valB = parseFloat(b[`Meta ${añoMeta}`].replace(/[^0-9.-]+/g,""));
                const valA = parseFloat(a[`Meta ${añoMeta}`].replace(/[^0-9.-]+/g,""));
                return valB - valA;
            });

            // Fila de Totales
            tablaFinal.push({
                "Grupo Comercial": "--- TOTAL GENERAL ---",
                "Cias": "---",
                "Agentes": "---",
                [`Póls. ${añoBase}`]: tPolsB,
                [`Real ${añoBase}`]: tPrimaB.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                [`Póls. ${añoMeta}`]: tPolsM,
                [`Meta ${añoMeta}`]: tPrimaM.toLocaleString('en-US', {style: 'currency', currency: 'USD'}),
                "Var %": (((tPrimaM / tPrimaB) - 1) * 100).toFixed(2) + "%",
                "Análisis": "📊"
            });

            return tablaFinal;
        }

        /**
         * bsg_renderizarTablaAseguradoras
         * Objetivo: Dibujar la tabla de aseguradoras con limpieza garantizada del DOM.
         */
        function bsg_renderizarTablaAseguradoras(dataProyectada, containerId = "contenedor-inteligencia") {
            const container = document.getElementById(containerId);
            if (!container) return console.error("Contenedor no encontrado");

            // --- LIMPIEZA TOTAL ---
            container.innerHTML = ""; 

            // Preparamos los datos usando la lógica de agrupación
            const resumen = bsg_vistaResumidaCompañia(dataProyectada);

            // Crear tabla con clases de estilo (Bootstrap o CSS propio)
            const table = document.createElement("table");
            table.className = "table table-hover table-striped shadow-sm border animate__animated animate__fadeIn";
            
            table.innerHTML = `
                <thead class="table-dark">
                    <tr>
                        <th>Aseguradora</th>
                        <th class="text-center">Póls. 26</th>
                        <th class="text-end">Real 2026</th>
                        <th class="text-center">Póls. 27 (M)</th>
                        <th class="text-end">Meta 2027</th>
                        <th class="text-center">Var %</th>
                        <th>Estado</th>
                    </tr>
                </thead>
                <tbody>
                    ${resumen.map(r => {
                        const badgeClass = r["Sugerencia"].includes("🚩") ? "bg-danger" : "bg-success";
                        const rowClass = r["Sugerencia"].includes("🚩") ? "table-warning" : "";
                        
                        return `
                            <tr class="${rowClass}">
                                <td><strong>${r.Compañía}</strong></td>
                                <td class="text-center">${r["Póls. 26"]}</td>
                                <td class="text-end text-secondary">${r["Real 2026"]}</td>
                                <td class="text-center fw-bold">${r["Póls. 27 (M)"]}</td>
                                <td class="text-end fw-bold text-primary">${r["Meta 2027"]}</td>
                                <td class="text-center">${r["Var. %"]}</td>
                                <td><span class="badge ${badgeClass}">${r["Sugerencia"]}</span></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            `;

            container.appendChild(table);
            console.log("✅ Vista de Aseguradoras renderizada con limpieza.");
        }

        /**
         * bsg_renderizarResumenAseguradorasUI
         * Objetivo: Poblar el site con auditoría de Carriers, conteos de R/A/G y alertas.
         * Garantiza limpieza absoluta del contenedor.
         */

        export function bsg_renderizarResumenAseguradorasUI(proyeccion, inflacionRef) {
            // 1. Procesamos la data agrupada (Aseguradora, Ramos, Grp/Agt, etc.)
            // Eliminamos la detección manual del añoBase aquí, ya que bsg_vistaResumidaCompañia ya lo maneja
            const dataTabla = bsg_vistaResumidaCompañia(proyeccion, inflacionRef);

            const container = document.getElementById('summary-insurers-container');
            if (!container || dataTabla.length === 0) return;

            container.innerHTML = '';
            const headers = Object.keys(dataTabla[0]);

            const table = document.createElement('table');
            table.className = "table table-hover table-sm border shadow-sm animate__animated animate__fadeIn";
            
            table.innerHTML = `
                <thead class="table-dark">
                    <tr>${headers.map(h => `<th class="text-center small">${h}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${dataTabla.map(r => {
                        const esTotal = r.Aseguradora?.includes("TOTAL");
                        const analísis = r.Análisis;
                        
                        let rowClass = esTotal ? "table-secondary fw-bold" : "";
                        if (analísis.includes("🚩")) rowClass = "table-danger text-danger fw-bold";
                        if (analísis.includes("⚠️")) rowClass = "table-warning";

                        return `
                        <tr class="${rowClass}">
                            ${headers.map(h => {
                                let val = r[h];
                                let align = "text-center";
                                
                                // AJUSTE: Forzamos 2 decimales en la columna Var %
                                if (h === "Var %" ) {
                                const num = parseFloat(val);
                                val = !isNaN(num) ? num.toFixed(2) + "%" : val;
                                }

                                if (h === "Aseguradora") align = "text-left fw-bold";
                                if (h.includes("Real") || h.includes("Meta")) align = "text-right";
                                
                                return `<td class="${align}">${val}</td>`;
                            }).join('')}
                        </tr>`;
                    }).join('')}
                </tbody>
            `;
            container.appendChild(table);
        }

        /**
         * bsg_renderizarTablaRamosUI
         * Renderiza la tabla de auditoría agrupada por Ramos.
         */

        export function bsg_renderizarTablaRamosUI(dataRamos) {
            const container = document.getElementById('summary-insurers-container');
            if (!container || dataRamos.length === 0) return;

            container.innerHTML = '';
            const headers = Object.keys(dataRamos[0]);

            const table = document.createElement('table');
            table.className = "table table-hover table-sm border shadow-sm animate__animated animate__fadeIn";
            
            table.innerHTML = `
                <thead class="table-dark">
                    <tr>${headers.map(h => `<th class="text-center small">${h}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${dataRamos.map(r => {
                        const esTotal = r.Ramo.includes("TOTAL");
                        const analísis = r.Análisis;
                        
                        // Aplicación de estilos por estatus
                        let rowClass = esTotal ? "table-secondary fw-bold" : "";
                        if (analísis.includes("🚩")) rowClass = "table-danger text-danger fw-bold";
                        if (analísis.includes("⚠️")) rowClass = "table-warning";

                        return `
                        <tr class="${rowClass}">
                            ${headers.map(h => {
                                const val = r[h];
                                let align = "text-center";
                                if (h === "Ramo") align = "text-left fw-bold";
                                if (h.includes("Real") || h.includes("Meta")) align = "text-right";
                                return `<td class="${align}">${val}</td>`;
                            }).join('')}
                        </tr>`;
                    }).join('')}
                </tbody>
            `;
            container.appendChild(table);
        }

        /**
         * bsg_renderizarTablaGruposUI
         * Renderiza la tabla de auditoría agrupada por Ramos.
         */
        export function bsg_renderizarTablaGruposUI(dataGrupos) {
            const container = document.getElementById('summary-insurers-container');
            if (!container || dataGrupos.length === 0) return;

            container.innerHTML = '';
            const headers = Object.keys(dataGrupos[0]);

            const table = document.createElement('table');
            table.className = "table table-hover table-sm border shadow-sm animate__animated animate__fadeIn";
            
            table.innerHTML = `
                <thead class="table-dark">
                    <tr>${headers.map(h => `<th class="text-center small">${h}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${dataGrupos.map(r => {
                        const esTotal = r["Grupo Comercial"].includes("TOTAL");
                        const analísis = r.Análisis;
                        
                        let rowClass = esTotal ? "table-secondary fw-bold" : "";
                        if (analísis.includes("🚩")) rowClass = "table-danger text-danger fw-bold";
                        if (analísis.includes("⚠️")) rowClass = "table-warning";

                        return `
                        <tr class="${rowClass}">
                            ${headers.map(h => {
                                const val = r[h];
                                let align = "text-center";
                                if (h === "Grupo Comercial") align = "text-left fw-bold";
                                if (h.includes("Real") || h.includes("Meta")) align = "text-right";
                                return `<td class="${align}">${val}</td>`;
                            }).join('')}
                        </tr>`;
                    }).join('')}
                </tbody>
            `;
            container.appendChild(table);
        }


        /**
         * bsg_guardarPresupuestoEnDB
         * Guarda los segmentos en window.data.presupuestosCerrados, 
         * reemplazando solo los del año procesado para evitar duplicados.
         */

        export function bsg_guardarPresupuestoEnDB(nuevoPresupuesto) {
            if (!nuevoPresupuesto || nuevoPresupuesto.length === 0) {
                console.error("❌ No hay data para guardar.");
                return false;
            }

            // 1. Inicialización de estructura global
            if (!window.data) window.data = {};
            
            if (!Array.isArray(window.data.presupuestosCerrados)) {
                console.warn("⚠️ Inicializando contenedor de presupuestos...");
                window.data.presupuestosCerrados = [];
            }

            // 2. Identificamos el año meta del primer registro (ej: "2027")
            const añoMeta = nuevoPresupuesto[0].year;

            // 3. Limpieza de datos previos para el mismo año (Evita duplicados)
            const registrosOtrasVigencias = window.data.presupuestosCerrados.filter(p => p.year !== añoMeta);

            // 4. Persistencia combinada
            window.data.presupuestosCerrados = [...registrosOtrasVigencias, ...nuevoPresupuesto];

            console.log(`✅ Éxito: Presupuesto ${añoMeta} guardado.`);
            console.log(`📊 Segmentos totales en memoria: ${window.data.presupuestosCerrados.length}`);
            
            return true;
        }


        /**
         * bsg_validarIntegridadGuardado
         * Compara lo proyectado contra lo guardado para asegurar que no hay fugas.
         */
        export function bsg_validarIntegridadGuardado(dataProyectada, dataGuardada) {
            // 1. Monto Base (Viene de la data antes de proyeccion)
            const montoBase = Object.values(dataProyectada).reduce((acc, s) => acc + (s.kpis?.primaBase || 0), 0);
            
            // 2. Monto Meta (Lo que calculó el motor con inflación)
            const montoMeta = Object.values(dataProyectada).reduce((acc, s) => acc + (s.kpis?.primaProyectada || 0), 0);
            
            // 3. Monto Efectivamente Guardado
            const montoGuardado = dataGuardada.reduce((acc, s) => acc + (s.targetAmount || 0), 0);

            const diferencia = montoMeta - montoGuardado;

            // Formatear para consola o UI
            const fmt = (num) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

            console.group("📊 KPIs DE CONTROL DE PRESUPUESTO");
            console.log(`🔹 Monto Base (Año Anterior): ${fmt(montoBase)}`);
            console.log(`🚀 Monto Meta (Proyectado):    ${fmt(montoMeta)}`);
            console.log(`💾 Monto Guardado (DB Local):  ${fmt(montoGuardado)}`);
            
            if (Math.abs(diferencia) < 1) {
                console.log("✅ INTEGRIDAD TOTAL: Los montos coinciden perfectamente.");
            } else {
                console.warn(`⚠️ ALERTA: Diferencia de ${fmt(diferencia)}. Verifique redondeos.`);
            }
            console.groupEnd();

            return { montoBase, montoMeta, montoGuardado, diferencia };
        }


        export function bsg_renderizarReporteAuditoriaVisual(proyeccion, dataFinal) {
            const container = document.getElementById('bsg-audit-report-container');
            if (!container) return;

            // Mostramos el contenedor si estaba oculto
            container.style.display = 'block';

            const fmt = (n) => new Intl.NumberFormat('en-US', { 
                style: 'currency', 
                currency: 'USD',
                minimumFractionDigits: 2 
            }).format(n);

            // 1. Cálculos de Integridad
            const totalBase = Object.values(proyeccion).reduce((acc, s) => acc + (s.kpis?.primaBase || 0), 0);
            const totalMeta = Object.values(proyeccion).reduce((acc, s) => acc + (s.kpis?.primaProyectada || 0), 0);
            const totalGuardar = dataFinal.reduce((acc, reg) => acc + reg.targetAmount, 0);
            
            // Diferencia entre la meta teórica (con decimales) y lo que se guardará (enteros ajustados)
            const diferencia = Math.round(totalMeta) - totalGuardar;

            // 2. Inyección en el DOM
            document.getElementById('audit-badge-segments').innerText = `${dataFinal.length} Segmentos Únicos`;
            document.getElementById('audit-val-base').innerText = fmt(totalBase);
            document.getElementById('audit-val-meta').innerText = fmt(totalMeta);
            document.getElementById('audit-val-save').innerText = fmt(totalGuardar);
            
            const elDiff = document.getElementById('audit-val-diff');
            elDiff.innerText = fmt(diferencia);
            
            // Color dinámico para la diferencia
            if (Math.abs(diferencia) === 0) {
                elDiff.className = "h5 fw-bold text-success";
                elDiff.innerHTML = `<i class="fas fa-check-circle small"></i> ${fmt(diferencia)}`;
            } else {
                elDiff.className = "h5 fw-bold text-danger";
            }
        }


        export function bsg_actualizarPanelCifras(proyeccion, dataFinal) {
            console.log("--- 🔄 Actualizando Panel Visual ---");

            const fmt = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

            // 1. Cálculos
            const tBase = Object.values(proyeccion).reduce((acc, s) => acc + (s.kpis?.primaBase || 0), 0);
            const tMeta = Object.values(proyeccion).reduce((acc, s) => acc + (s.kpis?.primaProyectada || 0), 0);
            const tGuardar = dataFinal.reduce((acc, reg) => acc + reg.targetAmount, 0);
            const diff = Math.round(tMeta) - tGuardar;

            // 2. Referencias al DOM
            const elBase = document.getElementById('audit-val-base');
            const elMeta = document.getElementById('audit-val-meta');
            const elSave = document.getElementById('audit-val-save');
            const elDiff = document.getElementById('audit-val-diff');

            // DEBUG: Si alguno es null, lo sabremos de inmediato
            if (!elBase || !elMeta || !elSave) {
                console.error("❌ ERROR: No se encontraron los IDs en el HTML. Revisa el index.");
                return;
            }

            // 3. Inyección de valores
            elBase.innerText = fmt(tBase);
            elMeta.innerText = fmt(tMeta);
            elSave.innerText = fmt(tGuardar);
            elDiff.innerText = fmt(diff);

            // 4. Color del Badge
            const badge = document.getElementById('audit-diff-badge');
            if (badge) {
                badge.className = `badge rounded-pill border ${Math.abs(diff) < 1 ? 'bg-success-subtle text-success border-success' : 'bg-danger-subtle text-danger border-danger'}`;
            }

            console.log("✅ Panel Visual Actualizado con éxito.");
        }

        /**
         * PASO 6.2: bsg_renderizarVistaLimpia
         * Objetivo: Dibujar tablas asegurando que no quede rastro de consultas previas.
         */
        export function bsg_renderizarVistaLimpia(data, containerId = "budget-audit-table") {
            const container = document.getElementById(containerId);
            if (!container) return;

            // --- LIMPIEZA GARANTIZADA ---
            // 1. Vaciamos el contenido HTML
            container.innerHTML = ''; 
            // 2. Eliminamos clases residuales que puedan afectar el diseño
            container.className = 'table-responsive mt-3 animate__animated animate__fadeIn';

            if (!data || data.length === 0) {
                container.innerHTML = '<div class="alert alert-warning">No hay datos para mostrar en esta selección.</div>';
                return;
            }

            const headers = Object.keys(data[0]);
            
            const table = document.createElement('table');
            table.className = "table table-hover align-middle border shadow-sm";
            
            table.innerHTML = `
                <thead class="table-light">
                    <tr>${headers.map(h => `<th class="text-uppercase small fw-bold">${h}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${data.map(row => `
                        <tr>
                            ${headers.map(h => {
                                const val = row[h];
                                // Resaltado dinámico para alertas
                                let cellClass = "";
                                if (h === "Sugerencia" && val.includes("🚩")) cellClass = "table-danger fw-bold";
                                if (h === "Var. %" && parseFloat(val) > 20) cellClass = "text-danger fw-bold";
                                
                                return `<td class="${cellClass}">${val}</td>`;
                            }).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            `;

            container.appendChild(table);
        }


        export function bsg_resetTotalSeccionPresupuesto() {
            console.log("🧹 Iniciando limpieza profunda de la sección...");

            // 1. Limpiar Tablas de Resultados
            const contenedorTablas = document.getElementById('summary-insurers-container');
            if (contenedorTablas) contenedorTablas.innerHTML = '';

            // 2. Resetear Cifras de Auditoría
            const camposCifras = ['audit-val-base', 'audit-val-meta', 'audit-val-save', 'audit-val-diff'];
            camposCifras.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.innerText = "$0.00";
            });

            // 3. Resetear el Badge de Diferencia
            const badge = document.getElementById('audit-diff-badge');
            if (badge) {
                badge.className = "badge rounded-pill bg-light text-muted border";
                badge.innerHTML = 'Diferencia: <span id="audit-val-diff">$0.00</span>';
            }

            // 4. Limpiar Clases Activas de los Botones de Dimensión
            document.querySelectorAll('#bsg-action-buttons-container button').forEach(btn => {
                btn.classList.remove('btn-primary', 'shadow-lg');
                btn.classList.add('btn-dark');
            });

            // 5. Ocultar Zona de Acción Final
            const zonaFinal = document.getElementById('bsg-final-action-zone');
            if (zonaFinal) {
                zonaFinal.style.display = 'none';
            }

            // 6. Resetear Input de Inflación
            const inputInf = document.getElementById('bsg-inflation-input');
            if (inputInf) inputInf.value = "5.0";

            // --- 🟢 AJUSTE DE RUTA SEGURO: CONTROL DE VISTAS ---
            // Referencias a los contenedores del DOM
            const lobby = document.getElementById('budget-strategy-selector');
            const manualView = document.getElementById('annual-manual-budget-creating');
            const suggestedView = document.getElementById('annual-suggested-budget-creating');

            // Estado inicial: Solo el Lobby es visible
            if (lobby) lobby.style.display = 'block';
            if (manualView) manualView.style.display = 'none';
            if (suggestedView) suggestedView.style.display = 'none';

            console.log("✅ Sección purificada y Lobby restablecido.");
        }

        //--------------------------------------------------------------------------------------------
        // Seccion de reportes detallados por aseguradora, ramo y grupo comercial Presupuesto Cerrdos
        //--------------------------------------------------------------------------------------------

        /**
         * Recupera los datos de presupuestos guardados de la base de datos local.
         * Se asegura de retornar un array válido para evitar errores en el dashboard.
         */
        function obtenerDataCerradaSegura() {
            try {
                const data = window.data.presupuestosCerrados || [];
                
                if (!Array.isArray(data)) {
                    console.warn("⚠️ La data recuperada no es un array, inicializando vacío.");
                    return [];
                }

                // 🔍 ESPÍA DE DATOS DE DIAGNÓSTICO:
                // Imprime en la consola el primer registro para auditar sus propiedades reales
                if (data.length > 0) {
                    console.log("🕵️‍♂️ [Auditoría Budget Cerrado] Estructura del primer registro:", data[0]);
                } else {
                    console.warn("🕵️‍♂️ [Auditoría Budget Cerrado] window.data.presupuestosCerrados está vacío.");
                }

                return data.filter(reg => reg.targetAmount > 0 || reg.monthlyTargets);
                
            } catch (error) {
                console.error("❌ Error al recuperar data cerrada:", error);
                return [];
            }
        }        


        async function poblarFiltroCerrado(elementId, campo) {
            const select = document.getElementById(elementId);
            if (!select) return;

            const data = obtenerDataCerradaSegura();
            const idsUnicos = [...new Set(data.map(item => item[campo]))].filter(Boolean).sort();
            
            select.innerHTML = `<option value="ALL">${select.options[0].text}</option>`;

            const gruposAgregados = new Set();

            for (const id of idsUnicos) {
                let valorOption = id;
                let textoDisplay = id;

                if (campo === 'insurer') {
                    textoDisplay = await DataService.getAseguradoraName(id);
                } else if (campo === 'ramo') {
                    textoDisplay = await DataService.getRamoName(id);
                } else if (campo === 'agent') {
                    // Obtenemos el grupo del agente
                    const grupo = await DataService.getGroupByAgentId(id);
                    if (!grupo || gruposAgregados.has(grupo)) continue;
                    gruposAgregados.add(grupo);
                    valorOption = grupo;
                    textoDisplay = grupo;
                }

                const opt = document.createElement('option');
                opt.value = valorOption;
                opt.textContent = textoDisplay || valorOption;
                select.appendChild(opt);
            }
        }

        export async function initClosedBudgetDashboard() {
            // 1. Obtener la data base (puntos de retorno seguros)
            const data = obtenerDataCerradaSegura();
            if (data.length === 0) return;

            // 2. Poblar filtros una sola vez al inicio
            await Promise.all([
                poblarFiltroCerrado('f-main-insur', 'insurer'),
                poblarFiltroCerrado('f-main-ramos', 'ramo'),
                poblarFiltroCerrado('f-main-group', 'agent') 
            ]);

            /**
             * ORQUESTADOR DE DATOS: Esta función se ejecuta en cada cambio
             */
            const refreshDashboard = async () => {
                const valIns = document.getElementById('f-main-insur').value;
                const valRam = document.getElementById('f-main-ramos').value;
                const valGrp = document.getElementById('f-main-group').value;

                // A. Crear mapa de grupos (Cache para evitar múltiples llamadas asíncronas)
                const agentesUnicos = [...new Set(data.map(r => r.agent))];
                const grupoMap = {};
                await Promise.all(agentesUnicos.map(async id => {
                    grupoMap[id] = await DataService.getGroupByAgentId(id);
                }));

                // B. FILTRADO MAESTRO: Una sola pasada sobre la data
                const dataFiltrada = data.filter(reg => {
                    const matchIns = (valIns === 'ALL' || reg.insurer === valIns);
                    const matchRam = (valRam === 'ALL' || reg.ramo === valRam);
                    const matchGrp = (valGrp === 'ALL' || grupoMap[reg.agent] === valGrp);
                    return matchIns && matchRam && matchGrp;
                });

                // C. CÁLCULO DE MÉTRICAS (Monto Total y Año)
                const totalPrimas = dataFiltrada.reduce((acc, reg) => acc + parseFloat(reg.targetAmount || 0), 0);
                const anioBudget = dataFiltrada.length > 0 ? dataFiltrada[0].year : '----';

                // D. ACTUALIZACIÓN DE LA UI (Textos y Etiquetas)
                const displayTotal = document.getElementById('display-total-amount');
                const displayYear = document.getElementById('display-budget-year');

                if (displayTotal) {
                    displayTotal.innerText = new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'USD',
                        minimumFractionDigits: 0
                    }).format(totalPrimas);
                }

                if (displayYear) {
                    displayYear.innerText = anioBudget;
                }

                // E. RE-RENDERIZADO DE GRÁFICOS
                // Ahora pasamos la dataFiltrada a ambos para que las tortas también filtren
                await ClosedrenderDistribucionPies(dataFiltrada);
                await ClosedrenderMainBarAnalysis(dataFiltrada);
            };

            // 3. VINCULAR EVENTOS (Asignar el orquestador a los selectores)
            document.getElementById('f-main-insur').onchange = refreshDashboard;
            document.getElementById('f-main-ramos').onchange = refreshDashboard;
            document.getElementById('f-main-group').onchange = refreshDashboard;

            // Ejecución inicial para mostrar todo al cargar la vista
            await refreshDashboard();
        }


        /**
         * Renderiza las 3 tortas de distribución del Budget Cerrado.
         * Nivel Superior: Distribución Global.
         */
        export async function ClosedrenderDistribucionPies(data) {
            const distIns = {};
            const distRam = {};
            const distGrp = {};

            // 1. Agregación Rápida (Sincrónica)
            // Primero agrupamos por AGENTE (ID), no por nombre de grupo todavía
            const distByAgent = {};
            data.forEach(reg => {
                const monto = parseFloat(reg.targetAmount || 0);
                distIns[reg.insurer] = (distIns[reg.insurer] || 0) + monto;
                distRam[reg.ramo] = (distRam[reg.ramo] || 0) + monto;
                distByAgent[reg.agent] = (distByAgent[reg.agent] || 0) + monto;
            });

            // 2. Resolución en Paralelo (El "Turbo")
            // Resolvemos nombres de aseguradoras, ramos y grupos SIMULTÁNEAMENTE
            const [etiquetasIns, etiquetasRam, paresGrupoMonto] = await Promise.all([
                Promise.all(Object.keys(distIns).map(id => DataService.getAseguradoraName(id))),
                Promise.all(Object.keys(distRam).map(id => DataService.getRamoName(id))),
                Promise.all(Object.entries(distByAgent).map(async ([agentId, monto]) => {
                    const nombreGrupo = await DataService.getGroupByAgentId(agentId) || "Sin Grupo";
                    return { nombreGrupo, monto };
                }))
            ]);

            // 3. Consolidar montos de grupos (ya que varios agentes pertenecen al mismo grupo)
            const consolidadoGrp = {};
            paresGrupoMonto.forEach(p => {
                consolidadoGrp[p.nombreGrupo] = (consolidadoGrp[p.nombreGrupo] || 0) + p.monto;
            });

            // 4. Dibujo Inmediato
            dibujarGraficoTorta('c-pie-insur', etiquetasIns, Object.values(distIns), await Ut.generateDynamicPalette(etiquetasIns.length));
            dibujarGraficoTorta('c-pie-ramos', etiquetasRam, Object.values(distRam), await Ut.generateDynamicPalette(etiquetasRam.length));
            dibujarGraficoTorta('c-pie-groups', Object.keys(consolidadoGrp), Object.values(consolidadoGrp), await Ut.generateDynamicPalette(Object.keys(consolidadoGrp).length));
        }


        /**
         * Renderiza la barra de tendencia mensual del Budget Cerrado.
         * Nivel Inferior: Reacciona a los 3 filtros (Aseguradora-Ramo-Grupo).
         */

        // 📍 UBICACIÓN: Tu archivo 10_Budget.mjs

        export async function ClosedrenderMainBarAnalysis() {
            const data = obtenerDataCerradaSegura();
            const valIns = document.getElementById('f-main-insur').value;
            const valRam = document.getElementById('f-main-ramos').value;
            const valGrp = document.getElementById('f-main-group').value;

            const mesesKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            
            // Arreglos de 12 posiciones para cada métrica
            const totalesPrima = new Array(12).fill(0);
            const totalesComisionRecibida = new Array(12).fill(0);
            const totalesComisionAgentes = new Array(12).fill(0);

            // CACHE DE GRUPOS: Obtenemos todos los grupos de los agentes una sola vez
            const agentesUnicos = [...new Set(data.map(r => r.agent))];
            const grupoMap = {};
            await Promise.all(agentesUnicos.map(async id => {
                grupoMap[id] = await DataService.getGroupByAgentId(id);
            }));

            // Bucle ultra rápido indexado
            data.forEach(reg => {
                const matchIns = (valIns === 'ALL' || reg.insurer === valIns);
                const matchRam = (valRam === 'ALL' || reg.ramo === valRam);
                const matchGrp = (valGrp === 'ALL' || grupoMap[reg.agent] === valGrp);

                if (matchIns && matchRam && matchGrp) {
                    
                    // 1. Acumulación por meses para Prima (Tu lógica original)
                    if (reg.monthlyTargets) {
                        mesesKeys.forEach((m, i) => {
                            totalesPrima[i] += parseFloat(reg.monthlyTargets[m] || 0);
                        });
                    }

                    // 2. 🌟 Acumulación por meses para Comisiones ALINEADA CON TU BD NATIVA
                    // Cambiamos las llaves viejas por tus propiedades reales mapeadas mes a mes
                    mesesKeys.forEach((m, i) => {
                        if (reg.monthlyComRecv) {
                            totalesComisionRecibida[i] += parseFloat(reg.monthlyComRecv[m] || 0);
                        }
                        if (reg.monthlyComAgnt) {
                            totalesComisionAgentes[i] += parseFloat(reg.monthlyComAgnt[m] || 0);
                        }
                    });
                }
            });

            // 📊 Renderizado del Gráfico de Prima Existente
            dibujarGraficoBarras('c-main-bar-seasonality', totalesPrima);

            // 📊 Renderizado del Nuevo Gráfico de Comisiones con los arreglos mensuales
            if (typeof dibujarGraficoDistribucionComisiones === 'function') {
                dibujarGraficoDistribucionComisiones(
                    'c-closed-commission-share', 
                    totalesComisionRecibida, 
                    totalesComisionAgentes
                );
            }
        }



        /**
         * Motor interno para renderizar Gráficos de Torta
         */

        function dibujarGraficoTorta(canvasId, labels, values, colors) {
            const canvas = document.getElementById(canvasId);
            if (!canvas) {
                console.error(`No se encontró el canvas con ID: ${canvasId}`);
                return;
            }

            const ctx = canvas.getContext('2d');

            // Limpieza de instancias previas para evitar errores de Chart.js
            if (window.closedCharts && window.closedCharts[canvasId]) {
                window.closedCharts[canvasId].destroy();
            }

            window.closedCharts = window.closedCharts || {};
            window.closedCharts[canvasId] = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: labels,
                    datasets: [{
                        data: values,
                        backgroundColor: colors,
                        borderColor: '#ffffff',
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false, // CRÍTICO: Permite que el canvas se adapte al ancho del div flexible
                    layout: {
                        padding: 0 // Evita márgenes internos que empujen el layout
                    },
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                boxWidth: 8, // Más pequeño para ahorrar espacio horizontal
                                font: { size: 9 }, // Fuente compacta para evitar saltos de línea en la leyenda
                                padding: 10
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (item) => ` $${item.raw.toLocaleString()}`
                            }
                        }
                    },
                    cutout: '65%' // Hace el anillo más fino para una estética más limpia
                }
            });
        }

        /**
         * Motor interno para renderizar la Barra Maestra
         */
        function dibujarGraficoBarras(canvasId, dataValues) {
            const canvas = document.getElementById(canvasId);
            if (!canvas) return;

            const ctx = canvas.getContext('2d');

            if (window.closedCharts && window.closedCharts[canvasId]) {
                window.closedCharts[canvasId].destroy();
            }

            const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

            window.closedCharts[canvasId] = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: meses,
                    datasets: [{
                        label: 'Meta Mensual',
                        data: dataValues,
                        backgroundColor: '#4e73df',
                        borderRadius: 5
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true, ticks: { callback: (v) => '$' + v.toLocaleString() } }
                    },
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: { label: (item) => `Monto: $${item.raw.toLocaleString()}` }
                        }
                    }
                }
            });
        }


        // 📍 UBICACIÓN: Tu archivo de utilidades gráficas o controladores del Budget Cerrado

        /**
         * Motor definitivo para renderizar la Barra Apilada Mensual de Comisiones (Share)
         * Compara de forma nativa la dispersión de agentes frente al margen retenido.
         */
        export function dibujarGraficoDistribucionComisiones(canvasId, arrayComisionRecibida, arrayComisionAgentes) {
            const canvas = document.getElementById(canvasId);
            if (!canvas) {
                console.warn(`⚠️ No se encontró el elemento canvas con ID: ${canvasId}`);
                return;
            }

            const ctx = canvas.getContext('2d');

            // Control preventivo de instancias de Chart.js para evitar el error de "canvas ya en uso"
            if (!window.closedCharts) {
                window.closedCharts = {};
            }
            if (window.closedCharts[canvasId]) {
                window.closedCharts[canvasId].destroy();
            }

            const mesesLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

            // 🌟 MATEMÁTICA LIMPIA: Calcular el Margen Real Retenido por la Corredora mes a mes
            // Restamos la comisión que se lleva el agente (Dispersión) de la comisión total recibida.
            const arrayMargenRetenido = arrayComisionRecibida.map((metaTotalMes, i) => {
                const comisionAgenteMes = arrayComisionAgentes[i] || 0;
                // Evitamos valores negativos por cualquier residuo extremo de redondeo
                return Math.max(0, Math.round((metaTotalMes - comisionAgenteMes) * 100) / 100);
            });

            // Crear la nueva instancia apilada (Stacked Bar Chart)
            window.closedCharts[canvasId] = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: mesesLabels,
                    datasets: [
                        {
                            label: 'Comisión Agentes (Dispersión)',
                            data: arrayComisionAgentes.map(v => Math.round(v)),
                            backgroundColor: '#ffc107', // Amarillo corporativo para KPIs de Agentes
                            stack: 'StackMensual',
                            borderRadius: 0
                        },
                        {
                            label: 'Margen Retenido Corredora',
                            data: arrayMargenRetenido.map(v => Math.round(v)),
                            backgroundColor: '#117a8b', // Azul/Verde oscuro para KPIs de Corredora
                            stack: 'StackMensual',
                            borderRadius: 4 // Un ligero redondeo superior para estética visual
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: {
                            stacked: true,
                            grid: { display: false } // Limpiamos las líneas verticales de fondo
                        },
                        y: {
                            stacked: true,
                            beginAtZero: true,
                            ticks: {
                                // Formatear el eje Y con signo de dólar y comas de miles sin decimales para limpieza
                                callback: (value) => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 0 })
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: true,
                            position: 'top',
                            labels: { boxWidth: 12, usePointStyle: true }
                        },
                        tooltip: {
                            backgroundColor: 'rgba(20, 24, 33, 0.95)',
                            titleFont: { size: 13, weight: 'bold' },
                            bodyFont: { size: 12 },
                            padding: 10,
                            cornerRadius: 6,
                            callbacks: {
                                // Formatear cada barra del stack de forma individual en el tooltip
                                label: (context) => {
                                    let label = context.dataset.label || '';
                                    if (label) label += ': ';
                                    if (context.raw !== undefined) {
                                        label += '$' + Math.round(context.raw).toLocaleString('en-US');
                                    }
                                    return label;
                                },
                                // Inyectar un pie de tooltip dinámico que sume el total exacto de la meta de ese mes
                                footer: (tooltipItems) => {
                                    const dataIndex = tooltipItems[0].dataIndex;
                                    const totalMes = arrayComisionRecibida[dataIndex] || 0;
                                    return `Meta Total Comisión: $${Math.round(totalMes).toLocaleString('en-US')}`;
                                }
                            }
                        }
                    }
                }
            });
            
            console.log(`📊 Gráfico '${canvasId}' renderizado con éxito leyendo datos estacionales nativos.`);
        }


        // 📍 UBICACIÓN: Tu archivo de controladores o utilidades (10_Budget.mjs)

        export async function exportClosedBudgetDashboardToPDF() {
            // 0. BLOQUEO DE SEGURIDAD PREVENTIVO
            const btn = document.getElementById('btn-budget-cerrado-GenPdf');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i> Generando...';
            }

            try {
                // 1. Obtener los 5 elementos Canvas del DOM
                const cInsur = document.getElementById('c-pie-insur');
                const cRamos = document.getElementById('c-pie-ramos');
                const cGroups = document.getElementById('c-pie-groups');
                const cPrima = document.getElementById('c-main-bar-seasonality');
                const cComision = document.getElementById('c-closed-commission-share');

                if (!cInsur || !cRamos || !cGroups || !cPrima || !cComision) {
                    throw new Error("No se encontraron todos los lienzos gráficos en el dashboard.");
                }

                // 2. Extraer imágenes en alta resolución (Base64)
                const imgInsur = cInsur.toDataURL('image/png', 1.0);
                const imgRamos = cRamos.toDataURL('image/png', 1.0);
                const imgGroups = cGroups.toDataURL('image/png', 1.0);
                const imgPrima = cPrima.toDataURL('image/png', 1.0);
                const imgComision = cComision.toDataURL('image/png', 1.0);

                // 3. Capturar variables contextuales de la cabecera
                const añoActivo = document.getElementById('display-budget-year')?.innerText || "2027";
                const totalPrimaHeader = document.getElementById('display-total-amount')?.innerText || "$ 0";
                
                const textInsur = document.getElementById('f-main-insur').options[document.getElementById('f-main-insur').selectedIndex].text;
                const textRamos = document.getElementById('f-main-ramos').options[document.getElementById('f-main-ramos').selectedIndex].text;
                const textGroup = document.getElementById('f-main-group').options[document.getElementById('f-main-group').selectedIndex].text;

                // 4. Inicializar jsPDF (Formato Carta / Vertical: 216mm x 279mm)
                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF('p', 'mm', 'letter');
                const marginX = 15;
                let currentY = 0;

                // --- FUNCIÓN INTERNA PARA AGREGAR ENCABEZADOS REUTILIZABLES ---
                const d_printHeader = (titleText) => {
                    //pdf.setFillColor(20, 24, 33); // Azul/Gris oscuro institucional
                    pdf.setFillColor(78, 115, 223); // Azul corporativo de la interfaz (#4e73df)
                    pdf.rect(0, 0, 216, 22, 'F');
                    pdf.setTextColor(255, 255, 255);
                    pdf.setFont("helvetica", "bold");
                    pdf.setFontSize(12);
                    pdf.text("CRM INSURANCE SUITE - BUSINESS INTELLIGENCE", marginX, 14);
                    
                    pdf.setFont("helvetica", "bold");
                    pdf.setFontSize(8);
                    pdf.text(`Presupuesto ${añoActivo}`, 216 - marginX - 25, 14);

                    // Subtítulo de Sección
                    pdf.setTextColor(33, 37, 41);
                    pdf.setFont("helvetica", "bold");
                    pdf.setFontSize(14);
                    pdf.text(titleText, marginX, 34);

                    pdf.setDrawColor(220, 220, 220);
                    pdf.line(marginX, 38, 216 - marginX, 38);
                };

                // --- FUNCIÓN INTERNA PARA AGREGAR PIE DE PÁGINA ---
                const d_printFooter = (pageNum) => {
                    pdf.setFont("helvetica", "italic");
                    pdf.setFontSize(8);
                    pdf.setTextColor(140, 140, 140);
                    pdf.text("Documento Informativo - Revisión de metas antes de la activación oficial.", marginX, 268);
                    pdf.text(`Página ${pageNum}`, 216 - marginX - 15, 268);
                };

                // ==========================================
                // PÁGINA 1: RESUMEN Y COMPOSICIÓN DE CARTERA
                // ==========================================
                d_printHeader("I. Composición de Cartera por Dimensión");
                
                // Cuadro informativo de filtros seleccionados
                currentY = 46;
                pdf.setFillColor(248, 249, 252);
                pdf.rect(marginX, currentY, 186, 18, 'F');
                pdf.setDrawColor(230, 235, 242);
                pdf.rect(marginX, currentY, 186, 18, 'S');

                pdf.setTextColor(78, 115, 223);
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(10);
                pdf.text(`Monto Consolidado de Prima Proyectada: ${totalPrimaHeader}`, marginX + 5, currentY + 7);

                pdf.setTextColor(110, 110, 110);
                pdf.setFont("helvetica", "normal");
                pdf.setFontSize(8.5);
                pdf.text(`Segmentación activa ->  ${textInsur}  |  ${textRamos}  |  ${textGroup}`, marginX + 5, currentY + 13);

                // Renderizar las 3 tortas en fila horizontal (Mismo comportamiento flex del HTML)
                currentY = 72;
                const widthTorta = 58;
                const heightTorta = 54;

                // Torta 1: Aseguradora
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(9.5);
                pdf.setTextColor(78, 115, 223);
                pdf.text("Distribución Aseguradora", marginX + 5, currentY);
                pdf.addImage(imgInsur, 'PNG', marginX, currentY + 4, widthTorta, heightTorta, undefined, 'FAST');

                // Torta 2: Ramo
                pdf.setTextColor(28, 200, 138);
                pdf.text("Distribución por Ramo", marginX + widthTorta + 10, currentY);
                pdf.addImage(imgRamos, 'PNG', marginX + widthTorta + 6, currentY + 4, widthTorta, heightTorta, undefined, 'FAST');

                // Torta 3: Grupo
                pdf.setTextColor(54, 185, 204);
                pdf.text("Distribución por Grupo", marginX + (widthTorta * 2) + 14, currentY);
                pdf.addImage(imgGroups, 'PNG', marginX + (widthTorta * 2) + 12, currentY + 4, widthTorta, heightTorta, undefined, 'FAST');

                // Sección inferior de la Página 1: Flujo de Producción Mensual (Primas)
                currentY = 148;
                pdf.setTextColor(33, 37, 41);
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(11);
                pdf.text("II. Flujo Mensual de Producción (Primas)", marginX, currentY);
                pdf.setDrawColor(220, 220, 220);
                pdf.line(marginX, currentY + 3, 216 - marginX, currentY + 3);

                pdf.addImage(imgPrima, 'PNG', marginX, currentY + 8, 186, 85, undefined, 'FAST');
                d_printFooter(1);

                // ==========================================
                // PÁGINA 2: ANÁLISIS DE DISPERSIÓN DE COMISIONES
                // ==========================================
                pdf.addPage();
                d_printHeader("III. Distribución de la Meta de Comisiones (Margen vs. Agentes)");

                currentY = 48;
                pdf.setTextColor(110, 110, 110);
                pdf.setFont("helvetica", "normal");
                pdf.setFontSize(9.5);
                pdf.text("Este gráfico detalla el análisis de dispersión estacional, comparando la porción de comisión", marginX, currentY);
                pdf.text("cedida a la fuerza de ventas (Agentes) frente al margen real neto retenido por la corredora.", marginX, currentY + 5);

                // Renderizar el gráfico de barras apiladas de comisiones a gran escala
                currentY = 64;
                pdf.addImage(imgComision, 'PNG', marginX, currentY, 186, 95, undefined, 'FAST');
                
                d_printFooter(2);

                // 5. Lanzar guardado del documento final
                pdf.save(`Dashboard_Budget_Cerrado_${añoActivo}.pdf`);
                Ut.showMessage('success', 'Reporte analítico de presupuestos descargado con éxito.');

            } catch (error) {
                console.error("❌ Fallo crítico al procesar el PDF del Dashboard:", error);
                Ut.showMessage('error', 'Ocurrió un error al empaquetar los lienzos visuales del reporte.');
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fas fa-file-pdf me-2"></i> Generar PDF';
                }
            }
        }

        // Vinculación global
        window.exportClosedBudgetDashboardToPDF = exportClosedBudgetDashboardToPDF;


        //--------------------------------------------------------------------------------------------
        // Seccion de activar nuevo presupuesto cerrado: renderizado de tablas y gestión de guardado
        //--------------------------------------------------------------------------------------------

        /**
         * Pasa el presupuesto de 'presupuestoCerrado' a 'presupuestos' (Histórico)
         * 1. Verifica duplicados por año.
         * 2. Normaliza la estructura.
         * 3. Limpia el origen tras el éxito.
         */
        /**
         * Activa el presupuesto cerrado pasándolo al histórico oficial.
         */
        /**
         * Proceso maestro para oficializar el presupuesto
         */

        export async function activateNewOfficialBudget() {
            try {
                const dataToActivate = obtenerDataCerradaSegura();
                if (!dataToActivate || dataToActivate.length === 0) return;

                const targetYear = dataToActivate[0].year;

                // 1. Verificación de duplicados
                const currentHistory = await DataService.getPresupuestos(); 
                const alreadyExists = currentHistory.some(b => b.year === targetYear);

                if (alreadyExists) {
                    if (!confirm(`¿Reemplazar el presupuesto oficial existente del año ${targetYear}?`)) return;
                }

                // 2. Normalización (Mantenemos IDs compuestos y campos clave)
                const officialData = dataToActivate.map(item => ({
                    ...item,
                    activatedAt: new Date().toISOString(),
                    status: 'OFFICIAL'
                }));

                // 3. Guardado en Histórico (window.data.presupuestos)
                await DataService.saveNewOfficialBudget(targetYear, officialData);

                // 4. Limpieza del borrador (window.data.presupuestoCerrado)
                await DataService.clearNewOfficialDraft();

                alert(`🎯 Presupuesto ${targetYear} activado exitosamente.`);

                // 5. ACTUALIZACIÓN AUTOMÁTICA DEL DASHBOARD
                // En lugar de ir al Lobby, mostramos el resultado en el Dashboard de BI
                const lobby = document.getElementById('budget-strategy-selector');
                const dashboardCerrado = document.getElementById('closed-budget-report-dashboard');

                if (lobby && dashboardCerrado) {
                    // Ocultamos el lobby y mostramos el dashboard informativo
                    lobby.style.display = 'none';
                    dashboardCerrado.classList.remove('d-none');
                    dashboardCerrado.style.display = 'block';

                    /**
                     * IMPORTANTE: 
                     * Debemos re-inicializar el dashboard para que 'obtenerDataCerradaSegura'
                     * ahora detecte que 'presupuestoCerrado' está vacío y salte a leer 
                     * la data oficial de 'presupuestos' que acabamos de guardar.
                     */
                    await initClosedBudgetDashboard();
                } else if (Principal.showBudgetLobby) {
                    // Fallback por si los elementos del DOM no están disponibles
                    Principal.showBudgetLobby();
                }

            } catch (error) {
                console.error("Error en activateNewOfficialBudget:", error);
                alert("Fallo en la activación oficial.");
            }
        }

