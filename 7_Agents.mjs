
import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from "./5_Clients.mjs";
import * as Ins from "./6_Carriers.mjs";
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";


import * as Principal from "./scripts.mjs";



        // --- NEW: Render Agent Table ---
        export async function renderAgentTable() {
            // 💡 Apuntamos a un contenedor general. Si en tu HTML usabas un div contenedor de la tabla,
            // puedes cambiar este ID por el del contenedor. Aquí usaremos un truco seguro para obtener el contenedor de la tabla.
            const tbodyOriginal = document.getElementById('agent-table-body');
            if (!tbodyOriginal) return;

            // Buscamos el contenedor padre (donde vive la tabla) para poder inyectar el buscador arriba
            const tableContainer = tbodyOriginal.closest('.table-responsive') || tbodyOriginal.parentElement;
            if (!tableContainer) return;

            // 1. Mostrar indicador de carga inmediato
            tableContainer.innerHTML = `
                <div class="loading-indicator">
                    <i class="fas fa-spinner fa-spin"></i> Cargando agentes...
                </div>
            `;

            // 2. Trabajo pesado: Descarga única de datos
            const agentes = await DataService.getAgentes();
            const agentKeys = Object.keys(agentes);

            if (agentKeys.length === 0) {
                tableContainer.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No hay agentes registrados.</p>';
                return;
            }

            // 3. Ordenar alfabéticamente el universo de agentes por nombre de forma permanente
            const sortedAgents = agentKeys
                .map(id => agentes[id])
                .sort((a, b) => a.nombre.localeCompare(b.nombre));

            // 4. Creamos la estructura fija: Barra de búsqueda superior y contenedor dinámico para la tabla
            tableContainer.innerHTML = `
                <div class="buscador-agentes-container" style="margin-bottom: 15px; display: flex; gap: 10px;">
                    <input type="text" id="input-buscar-agente" class="form-control" placeholder="🔍 Buscar por ID, Nombre, Grupo o Email..." style="padding: 8px 12px; width: 100%; max-width: 400px; border-radius: 6px; border: 1px solid #ccc;">
                </div>
                <div id="dinamico-tabla-agentes"></div>
            `;

            const contenedorTablaDinamica = document.getElementById('dinamico-tabla-agentes');
            const inputBuscar = document.getElementById('input-buscar-agente');

            // 5. Función de filtrado local reactivo en memoria
            const filtrarYRenderizarAgentes = () => {
                const termino = inputBuscar.value.toLowerCase().trim();

                // Filtramos sobre el array ya ordenado alfabéticamente
                const agentesFiltrados = sortedAgents.filter(agente => {
                    const id = (agente.id_agente || '').toLowerCase();
                    const nombre = (agente.nombre || '').toLowerCase();
                    const email = (agente.email || '').toLowerCase();
                    const grupo = (agente.grupo || '').toLowerCase();

                    return id.includes(termino) || 
                        nombre.includes(termino) || 
                        email.includes(termino) || 
                        grupo.includes(termino);
                });

                if (agentesFiltrados.length === 0) {
                    contenedorTablaDinamica.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No se encontraron agentes que coincidan.</p>';
                    return;
                }

                // ⚡️ Invocamos tu motor genérico centralizado
                Ut.renderizarListaSegmentada({
                    contenedor: contenedorTablaDinamica,
                    datos: agentesFiltrados,
                    cabeceras: ['ID Agente', 'Nombre', 'Email', 'Teléfono', '% Comisión', 'Grupo', 'Acciones'],
                    tamanoBloque: 10, // 💡 Bloque dinámico de 10 para tablas con densidad de texto
                    
                    // Renderizado de las columnas respetando tus propiedades exactas
                    renderFila: (agente) => `
                        <td>${agente.id_agente}</td>
                        <td>${agente.nombre}</td>
                        <td>${agente.email || 'N/A'}</td>
                        <td>${agente.telefono || 'N/A'}</td>
                        <td>${agente.agent_paidmentcomision_pct || 0}%</td>
                        <td>${agente.grupo || 'N/A'}</td>
                        <td>
                            <button class="btn-edit-agent btn-small" data-id="${agente.id_agente}" title="Editar">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-delete-agent btn-small btn-danger" data-id="${agente.id_agente}" title="Eliminar">
                                <i class="fas fa-trash"></i>
                            </button>
                        </td>
                    `,
                    
                    // Reactivación quirúrgica de tus listeners originales en cada segmento
                    alAsignarListeners: (filasNuevas) => {
                        filasNuevas.forEach(fila => {
                            // Botón Editar
                            fila.querySelector('.btn-edit-agent').addEventListener('click', (e) => {
                                const idAgente = e.currentTarget.getAttribute('data-id');
                                // Aquí el motor llama directamente a tus funciones globales/locales existentes
                                if (typeof editAgent === 'function') {
                                    editAgent(idAgente);
                                } else {
                                    console.log("Disparando edición para agente:", idAgente);
                                }
                            });

                            // Botón Eliminar
                            fila.querySelector('.btn-delete-agent').addEventListener('click', (e) => {
                                const idAgente = e.currentTarget.getAttribute('data-id');
                                if (typeof deleteAgent === 'function') {
                                    deleteAgent(idAgente);
                                } else {
                                    console.log("Disparando eliminación para agente:", idAgente);
                                }
                            });
                        });
                    }
                });
            };

            // 6. Conectar el input para que filtre en tiempo real al escribir
            inputBuscar.addEventListener('input', filtrarYRenderizarAgentes);

            // Primera ejecución automática para dibujar el estado inicial sin retrasos
            filtrarYRenderizarAgentes();
        }




        //--------Creacion de Agente Nuevo----------------//
        export async function handleAddAgent(event) {
            event.preventDefault();

            const agentId = document.getElementById('agent-id').value.trim();
            const agentName = document.getElementById('agent-name').value.trim();

            if (!agentId || !agentName) {
                Ut.showMessage('warning', 'El ID y el Nombre son obligatorios.');
                return;
            }

            // Validar si ya existe
            const agentesExistentes = await DataService.getAgentes();
            if (agentesExistentes[agentId]) {
                Ut.showMessage('error', `Ya existe un agente con el ID ${agentId}.`);
                return;
            }

            const newAgent = {
                id_agente: agentId,
                nombre: agentName,
                telefono: document.getElementById('agent-phone').value.trim(),
                email: document.getElementById('agent-email').value.trim(),
                // ⭐️ NUEVO: Campo de comisión del agente ⭐️
                agent_paidmentcomision_pct: parseFloat(document.getElementById('agent-commission-percent').value) || 0,
                // ----------------------------------------                
                direccion: document.getElementById('agent-address').value.trim(),
                grupo: document.getElementById('agent-group').value.trim(),
                fecha_ingreso: new Date().toISOString().split('T')[0]
            };

            try {
                // Usamos Ut.executeDataOperation para guardar y persistir
                await Ut.executeDataOperation(async () => {
                    await DataService.saveAgente(newAgent);
                    return newAgent;
                });

                document.getElementById('add-agent-form').reset();
                Ut.showMessage('success', `Agente '${agentName}' añadido correctamente.`);
                
                // Actualizar tabla y selectores globales
                await renderAgentTable();
                await Ut.updateSelectOptions(); 
                await Flt.updateFilterOptions(); // Para que aparezca en los filtros del dashboard

            } catch (error) {
                console.error(error);
                Ut.showMessage('error', 'Error al guardar el agente.');
            }
        }

        //---------------Sección Agentes------------------

        export async function handleEditAgent(event) {
            // Obtenemos el ID del dataset del botón (asegúrate que el botón tenga data-id)
            const agentId = event.currentTarget.dataset.id;
            
            try {
                const agente = await DataService.getAgenteById(agentId);
                
                if (!agente) {
                    Ut.showMessage('error', 'Agente no encontrado.');
                    return;
                }

                console.log("Editando agente:", agente);

                // 1. Llenar el formulario de edición con los IDs de tu HTML
                document.getElementById('edit-agente-id').value = agente.id_agente;
                document.getElementById('edit-agente-name').value = agente.nombre || '';
                document.getElementById('edit-agente-phone').value = agente.telefono || '';
                document.getElementById('edit-agente-email').value = agente.email || '';
                document.getElementById('edit-agente-address').value = agente.direccion || '';
                document.getElementById('edit-agente-group').value = agente.grupo || '';
                
                // Comisión (Verifica que el ID en index.html sea este)
                const commInput = document.getElementById('edit-agent-commission-percent');
                if (commInput) {
                    commInput.value = agente.agent_paidmentcomision_pct || 0;
                }

                // 2. Manejo de Vistas (Cambiamos de tabla a formulario)
                const tableView = document.getElementById('agents-view-content');
                const formView = document.getElementById('edit-agent-form');

                if (tableView) tableView.style.display = 'none';
                if (formView) {
                    formView.style.display = 'block';
                    formView.classList.add('active');
                }

                // 3. Vincular el botón de guardado (onsubmit)
                const editForm = document.getElementById('edit-agent-form-element');
                if (editForm) {
                    editForm.onsubmit = async (e) => {
                        e.preventDefault();
                        await handleEditAgentSubmission(e);
                    };
                }
                Ut.showMessage('info', `Editando agente: ${agente.nombre}`);

            } catch (error) {
                console.error("Error en handleEditAgent:", error);
                Ut.showMessage('error', 'Error al cargar los datos del agente.');
            }
        }

        /**
         * Procesa el guardado de los cambios de un agente editado
         */
        export async function handleEditAgentSubmission(event) {
            if (event) event.preventDefault();

            const agentId = document.getElementById('edit-agente-id').value;
            
            try {
                // 1. Recuperamos el objeto original para no perder datos históricos
                const originalAgent = await DataService.getAgenteById(agentId);

                // 2. Creamos el objeto actualizado
                const updatedAgent = {
                    ...originalAgent,
                    nombre: document.getElementById('edit-agente-name').value.trim(),
                    telefono: document.getElementById('edit-agente-phone').value.trim(),
                    email: document.getElementById('edit-agente-email').value.trim(),
                    direccion: document.getElementById('edit-agente-address').value.trim(),
                    grupo: document.getElementById('edit-agente-group').value.trim() || (originalAgent ? originalAgent.grupo : ''),
                    // Mantenemos consistencia con el nombre del campo de comisión
                    agent_paidmentcomision_pct: parseFloat(document.getElementById('edit-agent-commission-percent').value) || 0
                };

                // 3. Ejecutamos la operación de guardado
                await Ut.executeDataOperation(async () => {
                    await DataService.saveAgente(updatedAgent);
                    return true;
                });

                Ut.showMessage('success', `Agente ${updatedAgent.nombre} actualizado correctamente.`);

                // 4. MANEJO DE VISTAS: Ocultar formulario y mostrar tabla
                const editFormDiv = document.getElementById('edit-agent-form');
                const tableViewDiv = document.getElementById('agents-view-content');

                if (editFormDiv) {
                    editFormDiv.style.display = 'none';
                    editFormDiv.classList.remove('active');
                }
                
                if (tableViewDiv) {
                    tableViewDiv.style.display = 'block';
                    tableViewDiv.classList.add('active');
                }

                // 5. Refrescar datos en la UI
                await renderAgentTable();
                
                // Si tienes la función global para actualizar selects de filtros:
                if (typeof Ut.updateSelectOptions === 'function') {
                    await Ut.updateSelectOptions();
                }

            } catch (error) {
                console.error("Error en handleEditAgentSubmission:", error);
                Ut.showMessage('error', 'Error al actualizar el agente.');
            }
        }

        export async function handleDeleteAgent(eventOrId) {
            // 1. Extraer el ID (Soporta si viene el ID directo o el evento del botón)
            const agentId = (typeof eventOrId === 'string' || typeof eventOrId === 'number') 
                ? eventOrId 
                : eventOrId.currentTarget.dataset.id;

            if (!agentId) {
                console.error("No se pudo obtener el ID del agente para eliminar.");
                return;
            }

            if (!confirm(`¿Estás seguro de eliminar al agente con ID: ${agentId}?`)) {
                return;
            }

            try {
                // 2. Ejecutar la operación de eliminación
                await Ut.executeDataOperation(async () => {
                    // Nota: Asegúrate que en DataService se llame 'deleteAgente' o 'deleteAgent'
                    // Según tus logs anteriores, lo definimos como 'deleteAgente'
                    await DataService.deleteAgent(agentId); 
                    return true;
                });

                // 3. Notificaciones y Refresco de UI
                Ut.showMessage('success', `Agente ${agentId} eliminado correctamente.`);
                
                await renderAgentTable(); // Refresca la tabla de agentes
                
                // Actualizar filtros en otros módulos
                if (typeof Ut.updateSelectOptions === 'function') await Ut.updateSelectOptions();
                if (typeof Flt.updateFilterOptions === 'function') await Flt.updateFilterOptions();

            } catch (error) {
                console.error("Error en handleDeleteAgent:", error);
                Ut.showMessage('error', 'Error al eliminar el agente.');
            }
        }

        /**
         * Calcula la comisión pagada al agente.
         * FÓRMULA CORREGIDA: ComisiónAgente = (MontoRecibo * ComisionBasePct) * AgentPaidPct
         */
        export function calculateAgentCommission() {
            // 1. Obtener los valores de entrada
            const montoReciboEl = document.getElementById('new-receipt-monto');
            const comisionBasePctEl = document.getElementById('auto-comision-pct'); // Comisión de la aseguradora (ej: 15%)
            const agentPaidPctEl = document.getElementById('new-receipt-agent-paid-pct'); // Porcentaje pagado al agente (ej: 30%)
            const comisionAgenteEl = document.getElementById('new-receipt-agent-paid-comission'); // Resultado

            const montoRecibo = parseFloat(montoReciboEl?.value) || 0;
            
            // Extraer solo el número de 'auto-comision-base-pct', eliminando el '%'
            const comisionBasePctStr = comisionBasePctEl?.value?.replace('%', '') || '0';
            const comisionBasePct = parseFloat(comisionBasePctStr) / 100;

            const agentPaidPct = parseFloat(agentPaidPctEl?.value) / 100 || 0;

            // 2. CÁLCULO CORREGIDO
            
            // a) Calcular la Comisión BASE recibida (ej: $1000 * 15% = $150)
            const comisionBaseRecibida = montoRecibo * comisionBasePct;

            // b) Calcular la Comisión del AGENTE (ej: $150 * 30% = $45)
            const calculatedCommission = comisionBaseRecibida * agentPaidPct;

            // 3. Mostrar el resultado
            comisionAgenteEl.value = calculatedCommission.toFixed(2);
        }


        //-------------------Inicio de modulo de pagos de comisiones a Agentes---------------------

        /**
         * 1. Renderiza la tabla de comisiones pendientes de pago al agente.
         */

        export async function renderCommissionsPendingTable() {
            console.log("Entrando en renderCommissionsPendingTable");
            const tableBody = document.getElementById('commission-pending-table-body');
            const agentFilter = document.getElementById('filter-agent-commission');
            const groupFilter = document.getElementById('filter-group-commission');
            const totalSumDisplay = document.getElementById('commission-total-sum');

            if (!tableBody) return;

            const selectedAgentId = (agentFilter && agentFilter.value) ? agentFilter.value : 'todos';
            const selectedGroup = (groupFilter && groupFilter.value) ? groupFilter.value : 'todos';

            tableBody.innerHTML = '<tr><td colspan="11" class="text-center">Analizando criterios...</td></tr>';

            try {
                const recibos = await DataService.getRecibos();
                const recibosArray = Object.values(recibos || {});
                const agentes = window.data?.agentes || await DataService.getAgentes() || {};
                
                // Contadores para diagnóstico
                let cAgenteEncontrado = 0;
                let cMatchFiltrosUI = 0;
                let cEsPagadoCia = 0;
                let cEsPendienteAgt = 0;

                const filteredRecibos = recibosArray.filter(recibo => {
                    const idAgenteEnRecibo = String(recibo.id_agente || "").trim();
                    const agente = agentes[idAgenteEnRecibo];
                    
                    // Puerta 1: Existencia del agente
                    if (!agente) return false;
                    cAgenteEncontrado++;

                    // Puerta 2: Filtros de la interfaz (Agente/Grupo)
                    const matchAgente = (selectedAgentId === 'todos' || idAgenteEnRecibo === String(selectedAgentId).trim());
                    const matchGrupo = (selectedGroup === 'todos' || (agente.grupo && agente.grupo === selectedGroup));
                    if (!(matchAgente && matchGrupo)) return false;
                    cMatchFiltrosUI++;

                    // Puerta 3: ¿El recibo está PAGADO? (Cliente a Empresa)
                    const statusRecibo = (recibo.recibo_estatus || "").toString().toLowerCase().trim();
                    const esPagado = (statusRecibo === 'pagado');
                    if (!esPagado) return false;
                    cEsPagadoCia++;

                    // Puerta 4: ¿La comisión está PENDIENTE? (Empresa a Agente)
                    const statusComisionAgt = (recibo.agent_paidCom_st || "").toString().toLowerCase().trim();
                    const esPendiente = (statusComisionAgt === 'pendiente');
                    if (!esPendiente) return false;
                    cEsPendienteAgt++;

                    return true;
                });

                // REPORTE DE DIAGNÓSTICO EN CONSOLA
                console.log(`--- REPORTE DE FILTRADO ---`);
                console.log(`1. Con Agente válido: ${cAgenteEncontrado}`);
                console.log(`2. Pasan Filtros UI (Agente/Grupo): ${cMatchFiltrosUI}`);
                console.log(`3. Con recibo_estatus == 'pagado': ${cEsPagadoCia}`);
                console.log(`4. Con agent_paidCom_st == 'pendiente': ${cEsPendienteAgt}`);
                console.log(`---------------------------`);

                if (filteredRecibos.length === 0) {
                    tableBody.innerHTML = `<tr><td colspan="11" class="text-center text-muted">No hay registros que coincidan con todos los criterios.</td></tr>`;
                    return;
                }

                // ... Resto del código de renderizado (el que ya tienes de html += ...)
                let html = '';
                filteredRecibos.forEach(recibo => {
                    const agente = agentes[String(recibo.id_agente).trim()];
                    const montoPrima = parseFloat(recibo.recibo_monto || 0);
                    const pctCia = parseFloat(recibo.comision_pct || 0);
                    const comCia = montoPrima * (pctCia / 100);
                    const pctAgt = parseFloat(recibo.agent_paidmentcomision_pct || 0);
                    const comAgt = comCia * (pctAgt / 100);

                    html += `
                        <tr>
                            <td class="text-center"><input type="checkbox" class="commission-check" data-recibo-id="${recibo.numero_recibo}" data-commission-amount="${comAgt.toFixed(2)}"></td>
                            <td class="text-muted">${agente.grupo || 'Sin Grupo'}</td>
                            <td class="font-weight-bold">${agente.nombre}</td>
                            <td>${recibo.id_poliza}</td>
                            <td>${recibo.numero_recibo}</td>
                            <td>${recibo.fecha_estatus_recibo || 'S/F'}</td>
                            <td class="text-right">${Ut.formatCurrency(montoPrima)}</td>
                            <td class="text-center">${pctCia}%</td>
                            <td class="text-right">${Ut.formatCurrency(comCia)}</td>
                            <td class="text-center">${pctAgt}%</td>
                            <td class="text-right" style="font-weight: bold; color: var(--primary-color);">${Ut.formatCurrency(comAgt)}</td>
                        </tr>`;
                });
                tableBody.innerHTML = html;
                if (totalSumDisplay) totalSumDisplay.textContent = '$0.00';
                setupCommissionCheckListeners();

            } catch (error) {
                console.error("Error:", error);
            }
        }


        /**
         * Función que Actualiza el total acumulado y el estado del botón de liquidación.
         * Esta función es llamada por los listeners de los checkboxes individuales.
         */

        export function updateCommissionTotal() {
            const totalDisplay = document.getElementById('commission-total-sum');
            const btnLiquidate = document.getElementById('btn-liquidate-selected');
            
            // Solo sumamos los que están marcados actualmente en el DOM
            const selectedCheckboxes = document.querySelectorAll('.commission-check:checked');
            
            let totalSum = 0;
            selectedCheckboxes.forEach(cb => {
                // Importante: leer el monto del dataset que pusimos en el render
                totalSum += parseFloat(cb.dataset.commissionAmount || 0);
            });

            // Actualizar UI
            if (totalDisplay) {
                totalDisplay.textContent = Ut.formatCurrency(totalSum);
            }
            
            if (btnLiquidate) {
                btnLiquidate.disabled = (selectedCheckboxes.length === 0);
            }
        }

        /**
         * Función 2: Gestiona el checkbox de 'Seleccionar/Deseleccionar todo'. (FIX para el error reportado)
         * Asume que el ID es 'toggle-all-commissions'.
         */
        export function toggleAllCommissionChecks() {
            const toggleAll = document.getElementById('toggle-all-commissions');
            const individualChecks = document.querySelectorAll('.commission-check');
            
            if (toggleAll) {
                // Obtenemos el estado (chequeado o no) del checkbox maestro
                const isChecked = toggleAll.checked;
                
                // Aplicamos ese estado a todos los checkboxes individuales
                individualChecks.forEach(checkbox => {
                    checkbox.checked = isChecked;
                });
                
                // Recalculamos el total después de la selección masiva
                updateCommissionTotal();
            }
        }

        /**
         * Función 3: Configura los escuchadores de eventos al renderizar la tabla.
         * Esta función es llamada al final de renderCommissionsPendingTable().
         */

        export function setupCommissionCheckListeners() {
            // 1. Buscamos el checkbox maestro (el de arriba)
            const masterCheck = document.getElementById('check-all-commissions');
            // 2. Buscamos todos los individuales
            const individualChecks = document.querySelectorAll('.commission-check');

            if (masterCheck) {
                // Limpiamos cualquier evento previo clonando el nodo
                const newMaster = masterCheck.cloneNode(true);
                masterCheck.parentNode.replaceChild(newMaster, masterCheck);

                // Agregamos el evento de "marcar todos"
                newMaster.addEventListener('click', (e) => {
                    const isChecked = e.target.checked;
                    console.log(`Selección múltiple: ${isChecked ? 'Activada' : 'Desactivada'}`);
                    
                    // Forzamos el estado en todos los checks individuales
                    document.querySelectorAll('.commission-check').forEach(cb => {
                        cb.checked = isChecked;
                    });
                    
                    // Actualizamos el KPI inmediatamente
                    updateCommissionTotal();
                });
            }

            // 3. Listeners para los individuales (para que el KPI reaccione)
            individualChecks.forEach(checkbox => {
                checkbox.addEventListener('change', () => {
                    updateCommissionTotal();
                    // Si el usuario desmarca uno a mano, el de "todos" debe desmarcarse
                    if (!checkbox.checked && masterCheck) {
                        document.getElementById('check-all-commissions').checked = false;
                    }
                });
            });
        }

        /**
         * 4. Maneja el proceso de liquidación al hacer clic en el botón.
         * - Cambia agent_paidCom_st a 'Pagado'.
         * - Registra la fecha de pago en fecha_agent_paidCom_st.
         * - Recarga la tabla.
         */
        /**
         * Maneja el proceso de liquidación al hacer clic en el botón, con guardia de doble ejecución.
         */
            // Variable de control de estado (fuera de la función)
        let isLiquidationInProgress = false;
        export async function handleLiquidateSelected() {
            // 1. Guarda de seguridad
            if (isLiquidationInProgress) {
                console.warn('Liquidación en curso...');
                return;
            }
            
            const liquidateButton = document.getElementById('btn-liquidate-selected');
            const selectedCheckboxes = document.querySelectorAll('.commission-check:checked');
            
            if (selectedCheckboxes.length === 0) {
                Ut.showMessage('warning', 'Por favor, seleccione al menos una comisión.');
                return;
            }

            const totalAmountText = document.getElementById('commission-total-sum').textContent;
            if (!confirm(`¿Confirma el pago de ${selectedCheckboxes.length} comisiones por un total de ${totalAmountText}?`)) {
                return; 
            }
            
            isLiquidationInProgress = true; 
            if (liquidateButton) liquidateButton.disabled = true;

            try {
                // Usamos la utilidad centralizada para garantizar persistencia y manejo de errores
                await Ut.executeDataOperation(async () => {
                    const todayDate = new Date().toISOString().split('T')[0];
                    let count = 0;

                    selectedCheckboxes.forEach(checkbox => {
                        
                        const rId = checkbox.dataset.reciboId;
                            
                        // 1. Intentar acceso directo por ID (clave del objeto)
                        let reciboToUpdate = localDatabase.recibos[rId];

                        // 2. Si no lo encuentra, buscar por la propiedad numero_recibo
                        if (!reciboToUpdate) {
                            reciboToUpdate = Object.values(localDatabase.recibos).find(r => 
                                String(r.numero_recibo) === String(rId)
                            );
                        }

                        if (reciboToUpdate) {
                            reciboToUpdate.agent_paidCom_st = 'Pagado'; 
                            reciboToUpdate.fecha_agent_paidCom_st = todayDate; 
                            count++;
                            console.log(`Recibo ${reciboToUpdate.numero_recibo} actualizado: Comisión marcada como 'Pagado'.`,'fecha ',reciboToUpdate.fecha_agent_paidCom_st);
                        }


                    });

                    if (count === 0) throw new Error("No se encontraron recibos válidos para actualizar.");
                    return true; // Éxito
                });

                // Notificación elegante
                Ut.showMessage('success', `✅ ¡Liquidación exitosa! ${selectedCheckboxes.length} comisiones procesadas.`);
                
                // Refrescar la tabla (esto limpia la selección y reactiva el botón si es necesario)
                await renderCommissionsPendingTable(); 
                
            } catch (error) {
                console.error('Error al procesar la liquidación:', error);
                Ut.showMessage('error', `Error crítico: ${error.message}`);
            } finally {
                isLiquidationInProgress = false; 
            }
        }

        /**
         * Llena los dropdowns de Grupo y Agente con la data obtenida de DataService.
         * Para el estado de cuenta
         */
        export async function populateAgentStatementFilters() {
            console.log('Iniciando llenado de filtros de Estado de Cuenta...');

            // 1. Apuntar a los IDs que mencionas
            const agentSelect = document.getElementById('filter-agent-statement'); // Agente
            const groupSelect = document.getElementById('filter-group-statement');           // Grupo

            if (!agentSelect) {
                console.warn('❌ ERROR: No se encontró el elemento filter-agent-statement');
                return;
            }

            try {
                let agentesData = await DataService.getAgentes();
                let agentesArray = Array.isArray(agentesData) ? agentesData : Object.values(agentesData);

                // --- LLENAR FILTRO DE AGENTES ---
                agentSelect.innerHTML = '<option value="todos">Todos los Agentes</option>';
                
                // Ordenar alfabéticamente
                agentesArray.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

                const gruposExistentes = new Set(); // Para recolectar grupos únicos

                agentesArray.forEach(agent => {
                    // Lógica para Agente
                    const optionAgt = document.createElement('option');
                    optionAgt.value = agent.id_agente;
                    const idDisplay = agent.id_agente_interno || agent.id_agente;
                    optionAgt.textContent = `${idDisplay} / ${agent.nombre || 'Sin Nombre'}`;
                    agentSelect.appendChild(optionAgt);

                    // Guardar el grupo si existe para el siguiente filtro
                    if (agent.grupo) {
                        gruposExistentes.add(agent.grupo);
                    }
                });

                // --- LLENAR FILTRO DE GRUPOS ---
                if (groupSelect) {
                    groupSelect.innerHTML = '<option value="todos">Todos los Grupos</option>';
                    
                    // Convertir el Set a Array y ordenar
                    Array.from(gruposExistentes).sort().forEach(grupo => {
                        const optionGrp = document.createElement('option');
                        optionGrp.value = grupo;
                        optionGrp.textContent = grupo;
                        groupSelect.appendChild(optionGrp);
                    });
                    console.log(`✅ Filtro de Grupos poblado con: ${gruposExistentes.size} grupos.`);
                }

                console.log('✅ Filtro de Agentes poblado correctamente.');

            } catch (error) {
                console.error('Error en populateAgentStatementFilters:', error);
            }
        }
        // Para el listado de comisiones pendientes
        export async function populateAgentPendingStatementFilters() {
            console.log('Iniciando llenado de filtros de Estado de Cuenta...');

            // 1. Apuntar a los IDs que mencionas
            const agentSelect = document.getElementById('filter-agent-commission'); // Agente
            const groupSelect = document.getElementById('filter-group-commission');           // Grupo

            if (!agentSelect) {
                console.warn('❌ ERROR: No se encontró el elemento filter-agent-commission');
                return;
            }

            try {
                let agentesData = await DataService.getAgentes();
                let agentesArray = Array.isArray(agentesData) ? agentesData : Object.values(agentesData);

                // --- LLENAR FILTRO DE AGENTES ---
                agentSelect.innerHTML = '<option value="todos">Todos los Agentes</option>';
                
                // Ordenar alfabéticamente
                agentesArray.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

                const gruposExistentes = new Set(); // Para recolectar grupos únicos

                agentesArray.forEach(agent => {
                    // Lógica para Agente
                    const optionAgt = document.createElement('option');
                    optionAgt.value = agent.id_agente;
                    const idDisplay = agent.id_agente_interno || agent.id_agente;
                    optionAgt.textContent = `${idDisplay} / ${agent.nombre || 'Sin Nombre'}`;
                    agentSelect.appendChild(optionAgt);

                    // Guardar el grupo si existe para el siguiente filtro
                    if (agent.grupo) {
                        gruposExistentes.add(agent.grupo);
                    }
                });

                // --- LLENAR FILTRO DE GRUPOS ---
                if (groupSelect) {
                    groupSelect.innerHTML = '<option value="todos">Todos los Grupos</option>';
                    
                    // Convertir el Set a Array y ordenar
                    Array.from(gruposExistentes).sort().forEach(grupo => {
                        const optionGrp = document.createElement('option');
                        optionGrp.value = grupo;
                        optionGrp.textContent = grupo;
                        groupSelect.appendChild(optionGrp);
                    });
                    //console.log(`✅ Filtro de Grupos poblado con: ${gruposExistentes.size} grupos.`);
                }

                //console.log('✅ Filtro de Agentes poblado correctamente.');

            } catch (error) {
                console.error('Error en populateAgentStatementFilters:', error);
            }
        }



        // scripts.js (AÑADIR ESTE BLOQUE)

        // =================================================================================
        // ⭐️ FUNCIONES DE FILTRADO Y RENDERIZADO DEL ESTADO DE CUENTA DE AGENTES ⭐️
        // =================================================================================

        // =================================================================================
        // ⭐️ FUNCIONES DE FILTRADO Y RENDERIZADO DEL ESTADO DE CUENTA DE AGENTES ⭐️
        // =================================================================================

        /**
         * 1. Obtiene los valores de los filtros del Estado de Cuenta de Agentes.
         */
        export function getAgentStatementFilters() {
            // Usamos el ID único para el filtro de estatus de comisión (para evitar el conflicto "Vigente")
            const filters = {
                agentId: document.getElementById('filter-agent-statement')?.value || 'Todos', 
                group: document.getElementById('filter-group-statement')?.value || 'Todos',
                // ⭐️ ESTA LÍNEA CORRIGE EL CONFLICTO DE ID ⭐️
                status: document.getElementById('filter-commission-statement-status')?.value || '', 
                dateFrom: document.getElementById('filter-date-from')?.value,
                dateTo: document.getElementById('filter-date-to')?.value,
            };
            return filters;
        }

        /**
         * 2. Renderiza la tabla del Estado de Cuenta, calcula totales, subtotales e inserta el HTML.
         */


        export async function renderAgentStatementTable(recibos) {
            const tableContainer = document.getElementById('commission-statement-results');
            const totalsCountEl = document.getElementById('total-receipts-count');
            const totalAmountEl = document.getElementById('total-statement-amount');
            
            const SUBTOTAL_COLSPAN = 7; 

            // Obtener data de referencia (usando window.data para asegurar el grupo)
            const agentes = window.data?.agentes || await DataService.getAgentes() || {};
            const aseguradoras = await DataService.getAseguradoras() || {};
            const ramos = await DataService.getRamos() || {}; 

            if (!tableContainer) return;

            if (!recibos || recibos.length === 0) {
                tableContainer.innerHTML = `<div class="alert alert-info">No se encontraron recibos para los filtros seleccionados.</div>`;
                if (totalsCountEl) totalsCountEl.textContent = 'Recibos Encontrados: 0';
                if (totalAmountEl) totalAmountEl.textContent = 'Total Comisiones Filtradas: $0.00'; 
                return;
            }

            let totalGlobalComisionAgente = 0;
            let currentStatus = null;
            let subtotalComisionAgente = 0;
            let subtotalPrimaBruta = 0;
            let subtotalCount = 0;

            // Estructura para almacenar las filas lógicas (tanto detalles como subtotales) antes de segmentar
            const listaFilasLogicas = [];

            // Función interna adaptada para retornar el string de la fila de subtotal
            const generateSubtotalRowHTML = (status, count, prima, comision) => {
                const colorClass = status.toLowerCase().includes('pendiente') ? 'subtotal-warning' :
                                status.toLowerCase().includes('pagado') ? 'subtotal-success' : 'subtotal-danger';
                
                return `
                    <tr class="subtotal-row ${colorClass}">
                        <td colspan="${SUBTOTAL_COLSPAN}" class="text-left font-weight-bold">
                            SUBTOTAL ${status.toUpperCase()} (${count} Recibos)
                        </td>
                        <td></td> <td></td> <td class="text-right font-weight-bold">${Ut.formatCurrency(prima)}</td>
                        <td></td> <td></td> <td class="text-right font-weight-bold">${Ut.formatCurrency(comision)}</td>
                    </tr>
                `;
            };

            // 1. 🧠 PROCESAMIENTO EN MEMORIA: Calculamos y estructuramos las filas de forma lineal
            recibos.forEach((recibo, index) => {
                const status = (recibo.agent_paidCom_st || 'Pendiente').trim();
                const primaBruta = parseFloat(recibo.recibo_monto || 0);
                const comisionPct = parseFloat(recibo.comision_pct || 0);
                const comisionAgentPct = parseFloat(recibo.agent_paidmentcomision_pct || 0);
                
                // Cálculo de comisión idéntico al original
                const comisionAgente = (primaBruta * (comisionPct / 100)) * (comisionAgentPct / 100);

                // Control de subtotales por cambio de estatus
                if (currentStatus !== null && currentStatus !== status) {
                    listaFilasLogicas.push({
                        esSubtotal: true,
                        html: generateSubtotalRowHTML(currentStatus, subtotalCount, subtotalPrimaBruta, subtotalComisionAgente)
                    });
                    subtotalComisionAgente = 0;
                    subtotalPrimaBruta = 0;
                    subtotalCount = 0;
                }

                currentStatus = status;
                subtotalComisionAgente += comisionAgente;
                subtotalPrimaBruta += primaBruta;
                subtotalCount++;
                totalGlobalComisionAgente += comisionAgente;

                // Datos de referencia correlacionados
                const idAgente = String(recibo.id_agente).trim();
                const agente = agentes[idAgente] || {};
                const aseguradora = aseguradoras[recibo.id_aseguradora] || {};
                const ramo = ramos[recibo.ramo_id] || {}; 
                
                // Almacenamos la fila de detalle pre-renderizada
                const htmlDetalle = `
                    <tr class="detail-row">
                        <td class="text-muted small">${agente.grupo || 'Sin Grupo'}</td>
                        <td class="font-weight-bold">${agente.nombre || idAgente}</td>
                        <td>${aseguradora.nombre || recibo.id_aseguradora}</td>
                        <td>${ramo.nombre || recibo.ramo || 'N/A'}</td>
                        <td>${recibo.id_poliza || 'N/A'}</td>
                        <td>${recibo.numero_recibo || 'N/A'}</td>
                        <td>${recibo.recibo_estatus || 'N/A'}</td>
                        <td class="text-center"><span class="badge-status">${status}</span></td>
                        <td>${recibo.fecha_agent_paidCom_st || 'N/A'}</td>
                        <td class="text-right">${Ut.formatCurrency(primaBruta)}</td>
                        <td class="text-center">${comisionPct}%</td>
                        <td class="text-center">${comisionAgentPct}%</td>
                        <td class="text-right" style="font-weight: bold; color: var(--primary-color);">
                            ${Ut.formatCurrency(comisionAgente)}
                        </td>
                    </tr>
                `;

                listaFilasLogicas.push({ esSubtotal: false, html: htmlDetalle });

                // Si es el último registro del lote, inyectamos el cierre del subtotal correspondiente
                if (index === recibos.length - 1) {
                    listaFilasLogicas.push({
                        esSubtotal: true,
                        html: generateSubtotalRowHTML(currentStatus, subtotalCount, subtotalPrimaBruta, subtotalComisionAgente)
                    });
                }
            });

            // 2. 📊 ACTUALIZACIÓN DE CONTADORES: Refrescamos los paneles exteriores con la sumatoria global calculada
            if (totalsCountEl) totalsCountEl.textContent = `Recibos Encontrados: ${recibos.length}`;
            if (totalAmountEl) totalAmountEl.textContent = `Total Comisiones Filtradas: ${Ut.formatCurrency(totalGlobalComisionAgente)}`;

            // Limpiamos el contenedor para recibir la nueva estructura
            tableContainer.innerHTML = '';

            // 3. ⚡️ RENDERIZADO SEGMENTADO OPTIMIZADO: Delegamos al motor pasándole el set completo de filas
            Ut.renderizarListaSegmentada({
                contenedor: tableContainer,
                datos: listaFilasLogicas, // Pasamos el array mixto ordenado de filas lógicas
                cabeceras: [
                    'Grupo', 'Agente', 'Asegurador', 'Ramo', 'No. Póliza', 
                    'No. Recibo', 'Estatus Recibo', 'Estatus Com Agt', 'F. Estatus', 
                    'Prima Bruta', '% Cia', '% Agt', 'Comisión Agente'
                ],
                tamanoBloque: 20, // Bloque dinámico optimizado de 20 filas por tanda debido a la cantidad de datos
                
                // El motor recibe el objeto fila. Como el HTML ya está pre-calculado para asegurar la continuidad de los subtotales,
                // simplemente retornamos su propiedad `.html` limpia.
                renderFila: (filaObjeto) => filaObjeto.html,
                
                // Modificador avanzado para evitar que el motor envuelva las filas de subtotales en tags <tr> extras
                esEstructuraHtmlCompleta: true, 

                alAsignarListeners: () => {
                    // No se registran acciones individuales (Editar/Eliminar) en cada fila en esta sección de auditoría pura.
                    console.log("Bloque de estado de cuenta inyectado correctamente en el DOM.");
                }
            });
        }



        /**
         * 3. Filtra y Renderiza el Estado de Cuenta de Agentes (Manejador de submit del formulario).
         */
        // scripts.js (Reemplace su función async function filterAndRenderAgentStatement con esta)

        export async function filterAndRenderAgentStatement(event) {
            if (event) {
                event.preventDefault(); 
            }

            const user = LgDf.AuthService.getCurrentUser();
            const statementAgentFilterElement = document.getElementById('filter-agent-statement'); 

            if (statementAgentFilterElement && statementAgentFilterElement.closest('.form-group')) {
                const container = statementAgentFilterElement.closest('.form-group'); 
                if (user && user.role === 'AGENT') {
                    container.style.display = 'none';
                    statementAgentFilterElement.value = user.agentId; 
                } else {
                    container.style.display = 'block';
                }
            }

            const resultsContainer = document.getElementById('commission-statement-results');
            if (!resultsContainer) return;
            
            resultsContainer.innerHTML = `
                <div class="loading-indicator">
                    <i class="fas fa-spinner fa-spin"></i> Filtrando y construyendo el Estado de Cuenta...
                </div>
            `;

            try {
                const filters = getAgentStatementFilters();
                const allRecibos = await DataService.getRecibos(); 
                
                // ⭐️ CAMBIO CRÍTICO: Usar window.data.agentes para asegurar acceso al campo .grupo ⭐️
                const agentes = window.data?.agentes || await DataService.getAgentes() || {};
                
                let filteredRecibos = Object.values(allRecibos).filter(recibo => {
                    // 1. Filtro de Estatus
                    const comisionStatus = (recibo.agent_paidCom_st || '').toString().trim().toLowerCase();
                    if (filters.status && filters.status !== '' && filters.status !== 'todos') {
                        if (comisionStatus !== filters.status.toLowerCase()) return false;
                    }

                    // 2. Filtro de Agente
                    const filterAgent = String(filters.agentId || 'todos').toLowerCase();
                    if (filterAgent !== 'todos' && String(recibo.id_agente) !== String(filters.agentId)) {
                        return false;
                    }

                    // 3. ⭐️ CORRECCIÓN DEL FILTRO DE GRUPO ⭐️
                    const filterGroup = String(filters.group || 'todos').trim().toLowerCase();
                    if (filterGroup !== 'todos') {
                        // Buscamos al agente normalizando el ID para evitar el "undefined"
                        const idBuscado = String(recibo.id_agente || "").trim();
                        const agente = agentes[idBuscado];
                        
                        if (!agente) {
                            console.warn(`Agente ${idBuscado} no encontrado para filtro de grupo`);
                            return false;
                        }

                        const grupoAgente = String(agente.grupo || "Sin Grupo").trim().toLowerCase();
                        if (grupoAgente !== filterGroup) return false;
                    }

                    // 4. Filtro de Fechas
                    if (filters.dateFrom || filters.dateTo) {
                        const reciboDateStr = recibo.fecha_agent_paidCom_st || recibo.fecha_estatus_recibo;
                        if (!reciboDateStr) return false;
                        const reciboDate = new Date(reciboDateStr);
                        if (isNaN(reciboDate)) return false;

                        if (filters.dateFrom && reciboDate < new Date(filters.dateFrom)) return false;
                        if (filters.dateTo) {
                            const dTo = new Date(filters.dateTo);
                            dTo.setHours(23, 59, 59);
                            if (reciboDate > dTo) return false;
                        }
                    }

                    return true;
                });

                // Ordenamiento (Mantenemos tu lógica de prioridad)
                filteredRecibos.sort((a, b) => {
                    const statusOrder = { 'pendiente': 1, 'pagado': 2, 'anulado': 3 };
                    const stA = (a.agent_paidCom_st || "pendiente").toString().trim().toLowerCase();
                    const stB = (b.agent_paidCom_st || "pendiente").toString().trim().toLowerCase();
                    const statusA = statusOrder[stA] || 99;
                    const statusB = statusOrder[stB] || 99;

                    if (statusA !== statusB) return statusA - statusB;
                    return new Date(a.fecha_estatus_recibo || 0) - new Date(b.fecha_estatus_recibo || 0); 
                });

                await renderAgentStatementTable(filteredRecibos);

            } catch (error) {
                console.error("Error al filtrar el Estado de Cuenta:", error);
                resultsContainer.innerHTML = `<div class="alert alert-danger">❌ Error: ${error.message}</div>`;
            }
        }

        /**
         * Exporta la tabla específica del Estado de Cuenta de Comisiones de Agentes a un documento PDF.
         */
        /**
         * Exporta la tabla específica del Estado de Cuenta de Comisiones de Agentes a un documento PDF.
         */
        export function exportAgentStatementToPDF() {
            
            // Verificación de acceso y carga de la librería
            if (!window.jspdf || !window.jspdf.jsPDF) {
                alert("Error: Las librerías de exportación (jsPDF) no se cargaron. Recargue la página e inténtelo de nuevo.");
                console.error("❌ ERROR: La librería jsPDF o sus dependencias no están disponibles en la ventana.");
                return;
            }

            const { jsPDF } = window.jspdf; 
            const doc = new jsPDF('l', 'mm', 'a4'); 
            
            const tableId = 'statement-table';
            const table = document.getElementById(tableId);

            if (!table) {
                console.error("No se encontró la tabla de comisiones para exportar.");
                alert("Error: No hay datos para exportar. Por favor, realiza una búsqueda primero.");
                return;
            }

            const headStyles = {
                fillColor: [0, 77, 153], 
                textColor: 255,          
                fontStyle: 'bold',
                halign: 'center'
            };

            doc.setFontSize(16);
            doc.setTextColor(51); 
            doc.text("Estado de Cuenta de Comisiones de Agentes", 148, 15, null, null, "center");
            
            doc.setFontSize(10);
            const fechaExportacion = new Date().toLocaleDateString('es-MX', { 
                year: 'numeric', month: 'numeric', day: 'numeric', 
                hour: '2-digit', minute: '2-digit', second: '2-digit' 
            });
            doc.text(`Fecha de Exportación: ${fechaExportacion}`, 285, 10, null, null, "right");


            // Generación de la Tabla con autoTable
            doc.autoTable({
                html: `#${tableId}`, 
                startY: 25,         
                theme: 'striped',   
                styles: {
                    fontSize: 8,
                    cellPadding: 2,
                    lineColor: 200,
                    lineWidth: 0.1,
                    halign: 'left', 
                },
                headStyles: headStyles,
                // Alineación de texto en las columnas financieras
                columnStyles: {
                    7: { halign: 'right' }, // Prima Bruta (Col 8)
                    8: { halign: 'center' },// % Com. Empresa (Col 9)
                    9: { halign: 'center' },// % Com. Agente (Col 10)
                    10: { halign: 'right' } // Comisión Agente (Col 11)
                },
                didParseCell: function (data) {
                    // ⭐️ CORRECCIÓN DEL ERROR DE UNDEFINED ⭐️
                    const rawRow = data.row.raw;
                    
                    // Verificamos que rawRow exista Y que tenga la propiedad classList
                    if (rawRow && rawRow.classList) {
                        
                        const isSubtotalRow = rawRow.classList.contains('subtotal-row');

                        // 6. Manejo de Subtotales (para aplicar estilo en PDF)
                        if (isSubtotalRow) {
                            // Estilo para toda la fila de subtotal
                            data.cell.styles.fillColor = [224, 237, 249]; // Fondo azul claro
                            data.cell.styles.fontStyle = 'bold';

                            // 7. Alineación de títulos de subtotal (Solo para la primera columna fusionada)
                            if (data.column.index === 0) {
                                data.cell.styles.halign = 'left';
                            }
                        }
                    }
                },
                // Pie de página (Footer)
                didDrawPage: function (data) {
                    doc.setFontSize(10);
                    doc.text("Generado por el Sistema de Gestión de Cartera.", 15, doc.internal.pageSize.height - 10);
                    doc.text(`Página ${data.pageNumber}`, doc.internal.pageSize.width - 15, doc.internal.pageSize.height - 10, null, null, "right");
                }
            });

            // Guardar el PDF
            doc.save('Estado_Cuenta_Comisiones.pdf');
        }


        //-----------------------------------Utilities for Agents--------------------------------//



        