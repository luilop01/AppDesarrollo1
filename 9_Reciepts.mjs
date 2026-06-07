
import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from './5_Clients.mjs';
import * as Crs from './6_Carriers.mjs';
import * as Agt from './7_Agents.mjs';
import * as Plc from './8_Policy.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";
import { AuthService } from "./11_LoggingDef.mjs";

import * as Principal from "./scripts.mjs";



// Variable local al módulo para guardar los datos cargados
let currentPendingReceipts = [];
let currentFinalRole = 'user';


        //-------------------------Reccibos de prima--------------------------

        export async function renderPendingReceipts() {
            console.log('Entrando en renderPendingReceipts()');

            const userRaw = localStorage.getItem('currentUser');
            let finalRole = 'user';

            if (userRaw) {
                try {
                    const userObj = JSON.parse(userRaw);
                    finalRole = (userObj.role || 'user').toLowerCase();
                } catch (e) {
                    console.error("Error al parsear:", e);
                }
            }

            // 💾 Guardamos en la memoria del módulo
            let currentFinalRole = finalRole; 
            const isAdmin = (currentFinalRole === 'admin');

            // Manejo de visibilidad de filtros
            const adminFilters = document.getElementById('admin-filters');
            if (adminFilters) {
                if (isAdmin) {
                    adminFilters.classList.remove('d-none');
                    adminFilters.style.setProperty('display', 'contents', 'important');
                } else {
                    adminFilters.classList.add('d-none');
                    adminFilters.style.setProperty('display', 'none', 'important');
                }
            }

            // Carga de datos desde el servicio
            const recibosBase = await DataService.getRecibos();
            
            // 💾 Guardamos los recibos globalmente para que applyAlertFilters los use
            currentPendingReceipts = Object.values(recibosBase).filter(p => 
                (p.recibo_estatus || '').toLowerCase() === 'pendiente'
            );
            
            // 🖼️ Dibujamos la tabla por primera vez
            updateAlertsTableHTML(currentPendingReceipts, isAdmin);

            // 🔍 Poblamos los selectores de los filtros con los datos cargados
            populateAlertFilters(currentPendingReceipts, currentFinalRole);
        }

        // Nueva función auxiliar para dibujar solo el contenido de la tabla

        function updateAlertsTableHTML(data, isAdmin) {
            const container = document.getElementById('pending-receipts-table-container');
            if (!container) return;
            console.log("Dibujando tabla segmentada con datos:", data);
            
            // Limpiamos el contenedor original
            container.innerHTML = '';

            if (data.length === 0) {
                container.innerHTML = '<p class="alert info">No se encontraron recibos pendientes con estos criterios.</p>';
                return;
            }

            // ⚡️ Invocamos al motor genérico centralizado en Ut
            Ut.renderizarListaSegmentada({
                contenedor: container,
                datos: data,
                cabeceras: [
                    '<input type="checkbox" id="select-all-receipts">', // Inyectamos el checkbox maestro en la cabecera
                    'ID Recibo', 
                    'ID Póliza', 
                    'Grupo', 
                    'Agente', 
                    'Cliente', 
                    'Aseguradora', 
                    'Ramo', 
                    'Monto', 
                    'Fecha'
                ],
                tamanoBloque: 15, // 💡 Bloque dinámico de 15 registros para auditorías financieras
                
                // Mapeo preciso de cada columna de recibo basada en tu estructura de datos
                renderFila: (p) => {
                    const grupo = window.data.agentes[p.id_agente]?.grupo || 'N/A';
                    const agente = window.data.agentes[p.id_agente]?.nombre || p.id_agente;
                    const cliente = window.data.clientes[p.id_cliente]?.nombre || p.id_cliente;
                    const aseguradora = window.data.aseguradoras[p.id_aseguradora]?.nombre || p.id_aseguradora;
                    const montoFormateado = (p.recibo_monto || 0).toLocaleString('es-ES', { minimumFractionDigits: 2 });

                    return `
                        <td><input type="checkbox" class="receipt-checkbox" data-receipt-id="${p.id_recibo}"></td>
                        <td>${p.numero_recibo}</td>
                        <td>${p.id_poliza}</td>
                        <td>${grupo}</td>
                        <td>${agente}</td>
                        <td>${cliente}</td>
                        <td>${aseguradora}</td>
                        <td>${p.ramo}</td>
                        <td>$${montoFormateado}</td>
                        <td>${p.fecha_estatus_recibo}</td>
                    `;
                },
                
                // Callback que se ejecuta CADA VEZ que el motor inyecta un nuevo bloque de 15 filas
                alAsignarListeners: (filasNuevas) => {
                    // Evaluamos el estado actual del checkbox maestro para que las filas nuevas nazcan coordinadas
                    const checkboxMaestro = document.getElementById('select-all-receipts');
                    if (checkboxMaestro && checkboxMaestro.checked) {
                        filasNuevas.forEach(fila => {
                            const cb = fila.querySelector('.receipt-checkbox');
                            if (cb) cb.checked = true;
                        });
                    }
                    
                    // Re-vinculamos dinámicamente el listener del checkbox maestro si acaba de ser renderizado por el motor
                    const masterCb = document.getElementById('select-all-receipts');
                    if (masterCb && !masterCb.dataset.listenerAsignado) {
                        masterCb.dataset.listenerAsignado = "true"; // Evitamos duplicidad de eventos
                        masterCb.addEventListener('change', (e) => {
                            document.querySelectorAll('.receipt-checkbox').forEach(cb => {
                                cb.checked = e.target.checked;
                            });
                        });
                    }
                }
            });
        }


        export function applyAlertFilters() {
            const valAseg = document.getElementById('filter-aseguradora')?.value || "";
            const valRamo = document.getElementById('alert-filter-ramo')?.value || "";
            const valGrupo = document.getElementById('filter-grupo')?.value || "";
            const valAgente = document.getElementById('filter-agente')?.value || "";

            const filtered = currentPendingReceipts.filter(r => {
                const nombreAseg = window.data.aseguradoras[r.id_aseguradora]?.nombre || r.id_aseguradora;
                const nombreGrupo = window.data.agentes[r.id_agente]?.grupo || 'N/A';
                const nombreAgente = window.data.agentes[r.id_agente]?.nombre || r.id_agente;

                return (!valAseg || nombreAseg === valAseg) &&
                    (!valRamo || r.ramo === valRamo) &&
                    (!valGrupo || nombreGrupo === valGrupo) &&
                    (!valAgente || nombreAgente === valAgente);
            });
            console.log("Recibos después de aplicar filtros:", filtered);

            // Usamos el rol guardado para mantener la coherencia de columnas
            updateAlertsTableHTML(filtered, currentFinalRole === 'admin');
        }

        
        // Función auxiliar para llenar los filtros automáticamente

        function populateAlertFilters(receipts, role) {
            const isAdmin = (role === 'admin');

            // 1. Aseguradoras: Extraer nombre o ID, filtrar nulos y ordenar
            const aseguradoras = [...new Set(receipts.map(r => 
                localDatabase.aseguradoras[r.id_aseguradora]?.nombre || r.id_aseguradora
            ))].filter(Boolean).sort();

            // 2. Ramos: ⚠️ Aquí estaba el fallo. 
            // Añadimos filter(Boolean) para ignorar recibos sin ramo y r.id_ramo como respaldo
            const ramos = [...new Set(receipts.map(r => r.ramo || r.id_ramo))].filter(Boolean).sort();
            console.log("Ramos únicos extraídos para filtros:", ramos); // Verificación

            fillSelect('filter-aseguradora', aseguradoras, "Aseguradora");
            fillSelect('alert-filter-ramo', ramos, "Ramo");

            if (isAdmin) {
                // 3. Grupos y Agentes: Limpiamos también para evitar opciones vacías
                const grupos = [...new Set(receipts.map(r => 
                    localDatabase.agentes[r.id_agente]?.grupo || 'N/A'
                ))].filter(Boolean).sort();

                const agentes = [...new Set(receipts.map(r => 
                    localDatabase.agentes[r.id_agente]?.nombre || r.id_agente
                ))].filter(Boolean).sort();

                fillSelect('filter-grupo', grupos, "Grupo");
                fillSelect('filter-agente', agentes, "Agente");
            }
        }



        function fillSelect(id, items, defaultText) {
            const select = document.getElementById(id);
            if (!select) return;
            select.innerHTML = `<option value="">${defaultText}</option>`;
            items.forEach(item => {
                const opt = document.createElement('option');
                opt.value = item;
                opt.textContent = item;
                select.appendChild(opt);
            });
        }


        export async function updateReceiptStatus(newStatus) {

            // ⭐️ PASO 1.1: Obtener la fecha seleccionada del input ⭐️
            const receiptPaymentDateInput = document.getElementById('status-date-picker');
            // Si el input existe y tiene valor, lo usa. Si no, usa la fecha actual del sistema como fallback.
            const selectedDate = (receiptPaymentDateInput && receiptPaymentDateInput.value) 
                                ? receiptPaymentDateInput.value 
                                : new Date().toISOString().slice(0, 10);
                                
            console.log("Fecha de Pago a Registrar:", selectedDate); // Verificación

            // Paso 1: Obtener TODAS las casillas de verificación que están marcadas
            const selectedCheckboxes = document.querySelectorAll('.receipt-checkbox:checked');
            
            // ⭐️ CORRECCIÓN CLAVE: Definir y poblar receiptIdsToUpdate ⭐️
            const receiptIdsToUpdate = Array.from(selectedCheckboxes)
                                        .map(checkbox => checkbox.dataset.receiptId || checkbox.value) 
                                        .filter(id => id); 
            console.log("En updateReceiptStatus Recibos a actualizar:", receiptIdsToUpdate);

            // Paso 2: Validar si se seleccionó al menos una casilla
            if (receiptIdsToUpdate.length === 0) {
                Ut.showMessage('warning', 'Por favor, selecciona al menos un recibo.');
                return;
            }
            
            try {
                await Ut.executeDataOperation(async () => {
                    // Simulación de la latencia
                    await new Promise(resolve => setTimeout(resolve, 50));
                    
                    // LA VARIABLE today HA SIDO REEMPLAZADA POR selectedDate
                    // const today = new Date().toISOString().slice(0, 10); // <-- ¡ELIMINAR ESTA LÍNEA!

                    //const recibosBase= localDatabase.recibos;
                    //const policiesBase= localDatabase.polizas;

                    const recibosBase= window.data.recibos;
                    const policiesBase= window.data.polizas;

                    
                    // Lógica de manipulación de la DB para la actualización masiva
                    receiptIdsToUpdate.forEach(receiptId => {
                        if (recibosBase[receiptId]) {
                            // Actualizamos las propiedades directamente en localDatabase
                            console.log("En updateReceiptStatus Actualizando ID Recibo:", receiptId,"Status:",recibosBase[receiptId].recibo_estatus,"y Cambiará a:",newStatus);
                            
                            recibosBase[receiptId].recibo_estatus = newStatus;
                            
                            // ⭐️ FIX DE FECHA APLICADO AQUÍ ⭐️
                            recibosBase[receiptId].fecha_estatus_recibo = selectedDate;
                            
                            if(policiesBase[recibosBase[receiptId].id_poliza]){
                            policiesBase[recibosBase[receiptId].id_poliza].recibo_estatus = newStatus;
                            
                            // ⭐️ FIX DE FECHA APLICADO TAMBIÉN A LA PÓLIZA ⭐️
                            policiesBase[recibosBase[receiptId].id_poliza].fecha_estatus_recibo = selectedDate;  
                            }
                            console.log("En updateReceiptStatus Actualizando ID Recibo:", receiptId,"Status:",recibosBase[receiptId].recibo_estatus, "Fecha:", recibosBase[receiptId].fecha_estatus_recibo);
                        }
                    });
                    return true; // Retorna éxito
                });

                // Paso 4: Mostrar el mensaje de éxito y limpiar las selecciones (Lógica de la UI)
                Ut.showMessage('success', `El estatus de ${receiptIdsToUpdate.length} recibo(s) ha sido actualizado a '${newStatus}'.`);
                
                // Limpiar todas las casillas de verificación.
                selectedCheckboxes.forEach(checkbox => {
                    checkbox.checked = false;
                });

                // Asegúrate de que la casilla "Seleccionar todo" también se desmarque
                const selectAllCheckbox = document.getElementById('select-all-receipts');
                if (selectAllCheckbox) {
                    selectAllCheckbox.checked = false;
                }

                // Paso 5: Refrescar la tabla para reflejar los cambios (Lógica de la UI)
                await renderPendingReceipts();

            } catch (error) {
                console.error("Error al actualizar estatus de recibos:", error);
            }
        }

        /**
         * Rellena el select de pólizas en la sección de "Añadir Nuevo Recibo".
         */
        export async function populatePolicyDropdownForReceipt() {
            const selectEl = document.getElementById('new-receipt-poliza');
            if (!selectEl) return;
            
            // Asumo que DataService.getPolizas() existe
            const policies = await DataService.getPolizas(); 
            
            let optionsHtml = `<option value="">-- Seleccione una Póliza --</option>`;
            
            // Llenar el dropdown con ID de Póliza, Ramo y Tipo
            optionsHtml += policies.map(p => 
                `<option value="${p.id_poliza}">#${p.id_poliza} - ${p.ramo} - ${p.tipo_poliza}</option>`
            ).join('');

            selectEl.innerHTML = optionsHtml;
        }

        /**
         * Maneja el envío del formulario para guardar un nuevo recibo.
         */

        export async function handleAddReceiptSubmission(event) {
            event.preventDefault();

            const idPoliza = document.getElementById('new-receipt-poliza').value;
            const policy = await DataService.getPolizaById(idPoliza);

            if (!policy) {
                Ut.showMessage('error', `Error: Póliza ID ${idPoliza} no encontrada.`);
                return;
            }

            const numeroRecibo = document.getElementById('new-receipt-numero').value.trim();
            const reciboMonto = parseFloat(document.getElementById('new-receipt-monto').value);
            const reciboEstatus = document.getElementById('new-receipt-estatus').value;
            const fechaEstatusRecibo = document.getElementById('new-receipt-fecha-estatus').value;
            const agentPaidPct = parseFloat(document.getElementById('new-receipt-agent-paid-pct').value);
            const agentPaidSt = document.getElementById('new-receipt-agent-paid-status').value;
            const fechaAgentPaidSt = document.getElementById('new-receipt-agent-paid-date').value;
            const calculatedCommission = parseFloat(document.getElementById('new-receipt-agent-paid-comission').value)

            if (!numeroRecibo || reciboMonto <= 0) {
                Ut.showMessage('warning', 'Asegúrese de ingresar un Número de Recibo y un Monto.');
                return;
            }


            const newRecibo = {
                id_recibo: Ut.generateUniqueId('R'), 
                numero_recibo: numeroRecibo,
                recibo_monto: reciboMonto,
                recibo_estatus: reciboEstatus,
                fecha_estatus_recibo: fechaEstatusRecibo || new Date().toISOString().split('T')[0] || null,
                id_poliza: idPoliza,
                fecha_inicio: policy.fecha_inicio,
                ramo: policy.ramo,
                tipo_poliza: policy.tipo_poliza,
                status: policy.status,
                id_aseguradora: policy.id_aseguradora,
                id_agente: policy.id_agente,
                id_cliente: policy.id_cliente,
                agente: window.data.agentes[policy.id_agente]?.nombre || policy.id_agente,
                comision_pct: policy.comision_pct || 0,
                agent_paidmentcomision_pct: agentPaidPct,
                agent_paidCom_st: agentPaidSt,
                fecha_agent_paidCom_st: fechaAgentPaidSt || "",
                agent_paidmentcomision: calculatedCommission || 0, 
            };

            try {
                let huboCambiosCertificados = false;

                if (policy.tipo_poliza === 'Colectiva') {
                    const normalize = (val) => String(val || '').trim().toUpperCase();
                    const idsExistentes = (policy.certificados || []).map(c => normalize(c.id_certificado));

                    // --- 1. PRE-VALIDACIÓN Y PROCESO DE ALTAS ---
                    const fileAltas = document.getElementById('csv-altas-file')?.files[0];
                    if (fileAltas) {
                        const csvAltas = await Ut.readFileAsText(fileAltas);
                        const nuevasAltas = Plc.parseCollectivePolicyCsv(csvAltas);
                        
                        const duplicados = nuevasAltas
                            .map(n => normalize(n.id_certificado))
                            .filter(id => idsExistentes.includes(id));

                        if (duplicados.length > 0) {
                            // LANZAMOS ERROR PARA BLOQUEAR TODO
                            throw new Error(`BLOQUEO: Se detectaron ${duplicados.length} IDs duplicados que ya existen en la póliza. Revise el archivo de Altas.`);
                        }

                        if (nuevasAltas.length > 0) {
                            policy.certificados = [...(policy.certificados || []), ...nuevasAltas];
                            huboCambiosCertificados = true;
                        }
                    }

                    // --- 2. PRE-VALIDACIÓN Y PROCESO DE BAJAS ---
                    const fileBajas = document.getElementById('csv-bajas-file')?.files[0];
                    if (fileBajas) {
                        const csvBajas = await Ut.readFileAsText(fileBajas);
                        
                        // 1. Convertimos a array de líneas y filtramos vacíos
                        let lineas = csvBajas.split(/\r?\n/).filter(line => line.trim() !== "");

                        // 🚀 MEJORA: Si la primera línea contiene "ID" o "CERTIFICADO", la eliminamos (es el encabezado)
                        if (lineas.length > 0 && (lineas[0].toUpperCase().includes("ID") || lineas[0].toUpperCase().includes("CERT"))) {
                            console.log("Cabecera detectada y omitida:", lineas[0]);
                            lineas.shift(); 
                        }

                        const idsParaBaja = lineas
                            .map(line => normalize(line.split(',')[0]))
                            .filter(id => id !== "");

                        console.log("🔍 IDs reales para procesar baja:", idsParaBaja);

                        // 2. Validación de existencia (Triple Match: ID, Cédula o Nombre)
                        // Para que sea más flexible, comparamos contra todos los identificadores posibles
                        const noEncontrados = idsParaBaja.filter(idBuscado => {
                            return !policy.certificados.some(cert => 
                                normalize(cert.id_certificado) === idBuscado || 
                                normalize(cert.cedula) === idBuscado || 
                                normalize(cert.nombre) === idBuscado
                            );
                        });

                        if (noEncontrados.length > 0) {
                            throw new Error(`BLOQUEO: Los siguientes IDs del archivo de bajas no existen en la póliza: ${noEncontrados.join(', ')}`);

                        }

                        // 3. Si todo está OK, aplicamos las bajas
                        if (idsParaBaja.length > 0) {
                            policy.certificados = policy.certificados.map(cert => {
                                const idCert = normalize(cert.id_certificado);
                                const cedulaCert = normalize(cert.cedula);
                                const nombreCert = normalize(cert.nombre);

                                if (idsParaBaja.includes(idCert) || idsParaBaja.includes(cedulaCert) || idsParaBaja.includes(nombreCert)) {
                                    huboCambiosCertificados = true;
                                    return { 
                                        ...cert, 
                                        estatus_certificado: 'Inactivo', 
                                        fecha_baja: fechaEstatusRecibo || new Date().toISOString().split('T')[0] 
                                    };
                                }
                                return cert;
                            });
                        }
                    }

                }

                // --- 3. PERSISTENCIA (Solo si no hubo errores arriba) ---
                
                // Si hubo movimientos de certificados, actualizamos la póliza
                if (huboCambiosCertificados) {
                    await DataService.savePolicy(policy);
                }

                // Guardamos el recibo
                await DataService.saveRecibo(newRecibo);
                //await DtMg.saveDataToLocalStorage(); 

                Ut.showMessage('success', `Recibo **#${newRecibo.numero_recibo}** añadido con éxito.`);
                
                // Limpiar formulario y refrescar
                document.getElementById('add-receipt-form').reset();
                Plc.fillPolicyData(''); 
                
                if (typeof Plc.showPolicyDetails === 'function') {
                    Plc.showPolicyDetails(idPoliza);
                }


            } catch (error) {
                // 1. Log del error para desarrollo
                console.error("Transacción abortada:", error.message);

                // 2. Limpiar SECCIÓN DE ARCHIVOS CSV (Altas y Bajas)
                const inputAltas = document.getElementById('csv-altas-file');
                const inputBajas = document.getElementById('csv-bajas-file');
                
                if (inputAltas) inputAltas.value = ""; 
                if (inputBajas) inputBajas.value = "";

                // 3. Mostrar el mensaje de error al usuario (10 segundos de duración)
                Ut.showMessage('error', error.message, 10000); 

                // Opcional: Podrías añadir un efecto visual o foco al input para indicar que debe reintentar
                if (inputAltas) inputAltas.style.border = "1px solid red";
                setTimeout(() => { if (inputAltas) inputAltas.style.border = ""; }, 3000);
            }


        }

        // En 9_Reciepts.mjs

        export async function handleUpdateReceiptStatus(policyId, newStatus) {
            try {
                console.group(`🔄 Actualización Integral: ${policyId}`);
                
                const policy = localDatabase.polizas[policyId];
                const reciept = localDatabase.recibos ? Object.values(localDatabase.recibos).find(r => r.id_poliza === policyId) : null;
                if (!policy) throw new Error("Póliza no encontrada");

                // 1. ACTUALIZAR DATA DE LA PÓLIZA (La "madre")
                policy.recibo_estatus = newStatus;
                reciept.recibo_estatus = newStatus; // Si existe un recibo relacionado, lo actualizamos también
                
                // 2. ACTUALIZAR DATA DEL RECIBO (La visualización de cobranza)
                // Actualizamos la fecha de gestión para que el reporte sepa cuándo cambió
                policy.policy_receipt_status_date = new Date().toISOString().split('T')[0];
                policy.fecha_estatus_recibo= policy.policy_receipt_status_date; // Sincronizamos la fecha en ambos objetos
                reciept.fecha_estatus_recibo = policy.policy_receipt_status_date; // Sincronizamos la fecha en ambos objetos
                
                // Si tienes un objeto anidado de recibo o campos duplicados por compatibilidad:
                if (policy.recibo) {
                    policy.recibo.estatus = newStatus;
                    policy.recibo.fecha_estatus_recibo = (newStatus === 'Pagado') ? policy.policy_receipt_status_date : '';
                    reciept.recibo_estatus = newStatus;
                    reciept.fecha_estatus_recibo = policy.recibo.fecha_estatus_recibo;
                }

                console.log("✅ Datos actualizados en memoria local.");

                // 3. PERSISTENCIA TOTAL
                // Usamos la técnica de guardado manual que confirmamos que no falla
                const dataToSave = JSON.stringify(localDatabase);
                localStorage.setItem('gestorCarteraData', dataToSave);
                
                // Si tu backend/API está activo, intentamos sincronizar
                if (typeof DataService.saveData === 'function') {
                    await DataService.saveData(localDatabase);
                }

                console.groupEnd();

                // 4. FEEDBACK Y REFRESCO DE INTERFAZ
                Ut.showMessage('success', `Estatus actualizado a ${newStatus} en Póliza y Recibo.`);
                
                // Refrescamos la tabla de pólizas para ver el cambio de color/texto
                if (Plc && Plc.renderPoliciesTable) {
                    Plc.renderPoliciesTable();
                }
                
                // Si hay una función específica para la tabla de recibos, la llamamos:
                if (typeof renderReceiptsTable === 'function') {
                    renderReceiptsTable();
                }

            } catch (error) {
                console.error("❌ Error en actualización dual:", error);
                Ut.showMessage('danger', 'Error al sincronizar póliza y recibo.');
            }
        }


        export function renderReceiptsTable() {
            const container = document.getElementById('receipts-table-body');
            if (!container) return;

            container.innerHTML = ''; // Limpiamos la tabla

            // Obtenemos todas las pólizas y las convertimos en array para iterar
            const polizas = Object.values(localDatabase.polizas);

            if (polizas.length === 0) {
                container.innerHTML = '<tr><td colspan="7" style="text-align:center;">No hay recibos registrados</td></tr>';
                return;
            }

            polizas.forEach(policy => {
                const tr = document.createElement('tr');
                
                // Determinamos el color del badge según el estatus
                const statusClass = policy.recibo_estatus === 'Cobrado' ? 'status-paid' : 'status-pending';

                tr.innerHTML = `
                    <td>${policy.id_poliza}</td>
                    <td>${policy.cliente_nombre || 'N/A'}</td>
                    <td>${policy.ramo}</td>
                    <td>$${parseFloat(policy.prima_neta || 0).toLocaleString()}</td>
                    <td>${policy.fecha_vencimiento}</td>
                    <td>
                        <span class="status-badge ${statusClass}">
                            ${policy.recibo_estatus || 'Pendiente'}
                        </span>
                    </td>
                    <td>
                        <div class="receipt-actions">
                            <select id="new-status-${policy.id_poliza}" class="status-select-short">
                                <option value="Pendiente" ${policy.recibo_estatus === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                                <option value="Cobrado" ${policy.recibo_estatus === 'Cobrado' ? 'selected' : ''}>Cobrado</option>
                                <option value="Anulado" ${policy.recibo_estatus === 'Anulado' ? 'selected' : ''}>Anulado</option>
                            </select>
                            <button class="btn-update-receipt-status btn-icon" data-policy-id="${policy.id_poliza}" title="Guardar">
                                <i class="fas fa-save"></i>
                            </button>
                        </div>
                    </td>
                `;
                container.appendChild(tr);
            });
        }

//---------------------Fucion de ocultar o mostrar filtros de alerta---------------------

        /**
         * Configura la visibilidad de los filtros según el rol del usuario
         * @param {string} userRole - El rol obtenido del sistema de login (ej: 'admin', 'user')
         */
        export function authorizeAlertFilters(userRole) {
            const adminFiltersContainer = document.getElementById('admin-filters');
            
            if (!adminFiltersContainer) return;

            if (userRole === 'admin') {
                // 1. Quitamos la restricción visual
                adminFiltersContainer.classList.remove('d-none');
                
                // 2. Nos aseguramos que mantenga el comportamiento de fila que logramos
                adminFiltersContainer.style.display = 'contents'; 
                
                console.log("🔐 Acceso Administrativo: Filtros de Grupo y Agente activados.");
            } else {
                // Por seguridad, nos aseguramos que esté oculto y no ocupe espacio
                adminFiltersContainer.classList.add('d-none');
                adminFiltersContainer.style.display = 'none';
                
                console.log("🚫 Acceso Estándar: Filtros restringidos.");
            }
        }

        export function getActiveFilters(userRole) {
            const filters = {
                aseguradora: document.getElementById('filter-aseguradora').value,
                ramo: document.getElementById('alert-filter-ramo').value,
                // Solo capturamos estos si es admin
                grupo: (userRole === 'admin') ? document.getElementById('filter-grupo').value : "",
                agente: (userRole === 'admin') ? document.getElementById('filter-agente').value : ""
            };
            return filters;
        }
                
