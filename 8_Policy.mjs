

import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from "./5_Clients.mjs";
import * as Ins from "./6_Carriers.mjs";
import * as Agt from "./7_Agents.mjs";
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";
import { AuthService } from "./11_LoggingDef.mjs";
import {CERTIFICATE_COLUMN_MAP} from './scripts.mjs'


import * as Principal from "./scripts.mjs";



//==================================================================
//---------------------Ramos----------------------------------------

        export async function initializeRamos() {
            let currentRamos = await DataService.getRamos();
            
            // Lista de ramos iniciales (hardcodeada internamente)
            const initialRamosNames = [
                "VIDA", "AP", "HCM", "INCE&ROBO", 
                "RTI", "INDU&COMM", "RCG", "TRANS", 
                "AUTO&RCV", "HOGAR"
            ];

            // CRÍTICO: El chequeo ya no usa la variable global, solo verifica si el DataService está vacío.
            if (Object.keys(currentRamos).length === 0) {
                console.log("Migrando ramos iniciales al formato persistente de DataService...");
                const newRamosObject = {};
                
                // CONVERTIMOS LA LISTA INTERNA al formato de objeto persistente
                initialRamosNames.forEach(ramoName => {
                    // Generar el ID (ej: "Vida" -> "VIDA")
                    const ramoId = ramoName.toUpperCase().replace(/\s/g, '-').replace(/\./g, '');
                    newRamosObject[ramoId] = {
                        id: ramoId,
                        nombre: ramoName
                    };
                });
                
                // Guardamos el objeto directamente en la base de datos local
                localDatabase.ramos = newRamosObject; 
                
                // Guardar la base de datos local para que los ramos persistan
                //Ut.saveDataToLocalStorage(); 
                
                // Opcional: Actualizar currentRamos para el resto de la función si fuera necesario
                currentRamos = newRamosObject;
            }
        }

        /**
         * Llena el selector de ramos en el formulario de pólizas.
         * Asume que DataService.getRamos() devuelve un objeto { id: {id, nombre}, ... }
         */
        export async function updateRamoSelectOptions() {
            // Selectores para el formulario y el filtro principal
            const policyRamoSelect = document.getElementById('policy-ramo');
            // Si tuvieras un filtro de ramo: const filterRamoSelect = document.getElementById('filter-ramo');
            
            if (!policyRamoSelect) return; 

            const ramosObj = await DataService.getRamos();
            const ramos = Object.values(ramosObj); // Convertimos el objeto a un array
            
            policyRamoSelect.innerHTML = '';
            
            // Opción por defecto/vacio
            policyRamoSelect.add(new Option('-- Seleccione Ramo --', '', true, true)); 
            
            // Llenar con data de ramos
            ramos.forEach(r => {
                // Asumiendo que el valor de la opción es el nombre del ramo
                const option = new Option(r.nombre, r.nombre); 
                policyRamoSelect.add(option);
                
                // Si tienes el selector de filtro, haz lo mismo con option.cloneNode(true)
                // if (filterRamoSelect) { filterRamoSelect.add(option.cloneNode(true)); }
            });
        }

        export async function populateRamoSelects() {
            const ramoSelect = document.getElementById('policy-ramo');
            if (!ramoSelect) return;

            // 1. Obtener los ramos desde el DataService
            // Esto debería devolver el objeto { ID: { id: "VIDA", nombre: "VIDA" }, ...}
            const ramosObj = await DataService.getRamos();
            
            // Convertir el objeto de ramos a un array de los objetos de ramo
            const ramosArray = Object.values(ramosObj); 

            // 2. Limpiar opciones existentes (excepto la primera)
            ramoSelect.innerHTML = '<option value="">Seleccione un Ramo</option>';

            // 3. Generar las nuevas opciones
            ramosArray.forEach(ramo => {
                // Los datos de la póliza almacenan el Ramo en MAYÚSCULAS (ej. "VIDA").
                // Por lo tanto, el valor del option DEBE ser en MAYÚSCULAS.
                const optionValue = ramo.nombre.trim(); // Ya es "VIDA"
                
                const option = document.createElement('option');
                // ⭐️ CLAVE: El valor del option coincide con el formato almacenado en la póliza ⭐️
                option.value = optionValue;
                option.textContent = optionValue; 
                ramoSelect.appendChild(option);
            });
        }

        // NEW: Función para manejar el envío del formulario de "Añadir Ramo"
        export function handleAddRamo(event) {
            event.preventDefault();

            const form = document.getElementById('add-ramo-form');
            //onst ramoId = form['ramo-id'].value;
            //const ramoName = form['ramo-name'].value;

            if (data.ramos[ramoId]) {
                Ut.showMessage('error', `El ramo con ID ${ramoId} ya existe.`);
                return;
            }

            data.ramos[ramoId] = {
                id: ramoId,
                nombre: ramoName.toUpperCase()
            };

            form.reset();
            Ut.showMessage('success', `Ramo '${nombre}' añadido con éxito.`);
        }

//---------------------Policies----------------------------------------


        // NEW Funcion que construye la tabla de polizas en la base de datos
        export function renderPoliciesTab() {
            Ut.switchTab('policies-section', 'policies-view-content', 'policies-view-tab');
            Ut.renderTable('policies-table', data.polizas, [
                { key: 'id_poliza', label: 'ID Póliza' },
                { key: 'id_cliente', label: 'ID Cliente' },
                { key: 'ramo', label: 'Ramo' },
                { key: 'valor_prima', label: 'Prima' },
                { key: 'fecha_vencimiento', label: 'Vencimiento' },
                { key: 'estatus', label: 'Estatus' },
                { key: 'estatus_recibo', label: 'Estatus Recibo' }
            ]);
        }

        // NEW Funcion que construye la tabla de polizas en la base de datos

        export async function renderPoliciesTable() {
            const policiesTableContainer = document.getElementById('policies-table');
            if (!policiesTableContainer) {
                console.error("Error: Elemento 'policies-table' no encontrado en el DOM.");
                return;
            }
            
            // 1. Indicador de carga inicial inmediato
            policiesTableContainer.innerHTML = `
                <div class="loading-indicator">
                    <i class="fas fa-spinner fa-spin"></i> Cargando tabla de pólizas...
                </div>
            `;

            // 2. Trabajo pesado: Descarga de datos única
            const polizas = await DataService.getPolizas();
            const clientes = await DataService.getClientes();
            const aseguradoras = await DataService.getAseguradoras();

            const policiesArray = Object.values(polizas); 

            if (policiesArray.length === 0) {
                policiesTableContainer.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No hay pólizas registradas.</p>';
                return;
            }

            // 3. Creamos el contenedor del buscador superior y el contenedor de la tabla
            policiesTableContainer.innerHTML = `
                <div class="buscador-polizas-container" style="margin-bottom: 15px; display: flex; gap: 10px;">
                    <input type="text" id="input-buscar-poliza" class="form-control" placeholder="🔍 Buscar por Nro Póliza, Ramo, Cliente o Estatus..." style="padding: 8px 12px; width: 100%; max-width: 400px; border-radius: 6px; border: 1px solid #ccc;">
                </div>
                <div id="dinamico-tabla-polizas"></div>
            `;

            const contenedorTablaDinamica = document.getElementById('dinamico-tabla-polizas');
            const inputBuscar = document.getElementById('input-buscar-poliza');

            // 4. Función de filtrado local en memoria
            const filtrarYRenderizarPolizas = () => {
                const termino = inputBuscar.value.toLowerCase().trim();

                // Filtramos el array completo basándonos en múltiples campos útiles
                const polizasFiltradas = policiesArray.filter(policy => {
                    const nombreCliente = (clientes[policy.id_cliente]?.nombre || policy.id_cliente).toLowerCase();
                    const nombreAseguradora = (aseguradoras[policy.id_aseguradora]?.nombre || policy.id_aseguradora).toLowerCase();
                    const nroPoliza = (policy.id_poliza || '').toLowerCase();
                    const ramo = (policy.ramo || '').toLowerCase();
                    const estatus = (policy.estatus_poliza || policy.estatus || '').toLowerCase();

                    return nroPoliza.includes(termino) || 
                        ramo.includes(termino) || 
                        nombreCliente.includes(termino) || 
                        nombreAseguradora.includes(termino) ||
                        estatus.includes(termino);
                });

                if (polizasFiltradas.length === 0) {
                    contenedorTablaDinamica.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No se encontraron pólizas que coincidan con la búsqueda.</p>';
                    return;
                }

                // ⚡️ Invocamos tu motor genérico pasándole el subconjunto filtrado
                Ut.renderizarListaSegmentada({
                    contenedor: contenedorTablaDinamica,
                    datos: polizasFiltradas,
                    cabeceras: ['ID Póliza', 'ID Agente', 'Cliente', 'Aseguradora', 'Ramo', 'Fecha Inicio', 'Fecha Vencimiento', 'Estatus', 'Acciones'],
                    tamanoBloque: 15, // Mantenemos tu bloque dinámico de 15
                    
                    renderFila: (policy) => {
                        const nombreCliente = clientes[policy.id_cliente]?.nombre || policy.id_cliente;
                        const nombreAseguradora = aseguradoras[policy.id_aseguradora]?.nombre || policy.id_aseguradora;
                        const estatus = policy.estatus_poliza || policy.estatus;

                        return `
                            <td>${policy.id_poliza}</td>
                            <td>${policy.id_agente}</td>
                            <td>${nombreCliente}</td>
                            <td>${nombreAseguradora}</td>
                            <td>${policy.ramo}</td>
                            <td>${policy.fecha_inicio}</td>
                            <td>${policy.fecha_vencimiento}</td>
                            <td>${estatus}</td>
                            <td>
                                <button type="button" class="icon-btn view-btn" data-id="${policy.id_poliza}" title="Ver Detalle"><i class="fas fa-eye"></i></button>
                                <button type="button" class="icon-btn edit-btn" data-id="${policy.id_poliza}" title="Editar"><i class="fas fa-edit"></i></button>
                                <button type="button" class="icon-btn delete-btn" data-id="${policy.id_poliza}" title="Eliminar"><i class="fas fa-trash"></i></button>
                            </td>
                        `;
                    },
                    
                    alAsignarListeners: (filasNuevas) => {
                        filasNuevas.forEach(fila => {
                            fila.querySelector('.view-btn').addEventListener('click', (e) => {
                                showPolicyDetails(e.currentTarget.getAttribute('data-id'));
                            });
                            fila.querySelector('.edit-btn').addEventListener('click', (e) => {
                                editPolicy(e.currentTarget.getAttribute('data-id'));
                            });
                            fila.querySelector('.delete-btn').addEventListener('click', (e) => {
                                deletePolicy(e.currentTarget.getAttribute('data-id'));
                            });
                        });
                    }
                });
            };

            // 5. Escuchar el evento de escritura del usuario (Búsqueda en tiempo real)
            inputBuscar.addEventListener('input', filtrarYRenderizarPolizas);

            // Renderizamos la primera tanda con todos los datos disponibles al abrir la vista
            filtrarYRenderizarPolizas();
        }


        /**
         * Rellena los campos de solo lectura cuando se selecciona una póliza.
         * Se llama desde el Event Listener (corregido).
         * @param {string} policyId El ID de la póliza seleccionada.
         */
        export async function fillPolicyData(policyId) {
            // Obtener referencias a los campos auto-llenados
            const policyFields = {
                id: document.getElementById('auto-id-poliza'),
                fechaInicio: document.getElementById('auto-fecha-inicio'), // ⭐️ Nuevo campo ⭐️
                ramo: document.getElementById('auto-ramo'),
                tipoPoliza: document.getElementById('auto-tipo-poliza'),
                estatus: document.getElementById('auto-estatus-poliza'),
                aseguradoraId: document.getElementById('auto-id-aseguradora'),
                agenteId: document.getElementById('auto-id-agente'),
                clienteId: document.getElementById('auto-id-cliente'),
                // ⭐️ CAMBIO CRÍTICO 1: Nombre del campo de Comisión Base ⭐️
                comisionBasePct: document.getElementById('auto-comision-pct'),
                agentPaidPct: document.getElementById('new-receipt-agent-paid-pct')
                
            };
            
            const clearFields = () => {
                Object.values(policyFields).forEach(el => el.value = '');
            };

            if (!policyId) {
                clearFields();
                return;
            }

            const policy = await DataService.getPolizaById(policyId); 
            
            if (policy) {
                // Auto-llenado de campos de Póliza (Read-only)
                policyFields.id.value = policy.id_poliza || 'N/A';
                policyFields.fechaInicio.value = policy.fecha_inicio || 'N/A'; // ⭐️ Asignación de fecha_inicio ⭐️
                policyFields.ramo.value = policy.ramo || 'N/A';
                policyFields.tipoPoliza.value = policy.tipo_poliza || 'N/A';
                policyFields.estatus.value = policy.estatus || 'N/A';
                policyFields.aseguradoraId.value = DataService.getAseguradoraName(policy.id_aseguradora) || policy.id_aseguradora || 'N/A';
                policyFields.agenteId.value = policy.id_agente || 'N/A';
                policyFields.clienteId.value = policy.id_cliente || 'N/A';
                policyFields.comisionBasePct.value = (policy.comision_pct || 0) + '%'; 
                
                // Auto-llenado sugerido del porcentaje de comisión para el recibo
                policyFields.agentPaidPct.value = 30; // Valor por defecto del 30%
                
                Agt.calculateAgentCommission(); // Forzar el cálculo inicial

            } else {
                // Asumo que Ut.Ut.showMessage existe en su código
                Ut.showMessage('error', `Póliza con ID ${policyId} no encontrada.`); 
                clearFields(); 
            }
        }

        // Crea un Hash unico
        export function createPolicyHash(policy) {
            if (!policy || !policy.id_poliza || !policy.ramo || !policy.fecha_inicio) {
                console.error("No se pudo crear el hash. Faltan datos de la póliza.");
                return null;
            }
            const startYear = new Date(policy.fecha_inicio).getFullYear();
            return `${policy.id_poliza}-${policy.ramo}-${startYear}`;
        }
//-------------------------Renewal incoming-------------------------------------
         /* Renueva una póliza y su recibo lo coloca pendiente hasta que se de por pagado
         * @param {string} policyId El ID de la póliza a anular.
         */

        // UPDATE: Maneja la lista de renovacion desplegable con acciones activas
        export async function renderUpcomingRenewals(filter = 'all') {
            console.log(`🚀 Renderizando alertas de renovación segmentadas con filtro: ${filter}`);
            let policiesToShow;
            const policiesBase = await DataService.getPolizas();
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // 🛡️ Obtener el usuario actual para validar permisos de visión
            const currentUser = AuthService.getCurrentUser(); 
            const userRole = (currentUser?.role || "").toLowerCase().trim();
            const isAgent = userRole === 'broker' || userRole === 'agente';

            // 1. Capturar filtros adicionales del Administrador
            const filterAgente = document.getElementById('admin-filter-agente')?.value || 'all';
            const filterAseguradora = document.getElementById('admin-filter-aseguradora')?.value || 'all';
            const filterGrupo = document.getElementById('admin-filter-grupo')?.value || 'all';

            // 2. Filtrado inicial (Excluir anuladas)
            let allActivePolicies = Object.values(policiesBase).filter(p => 
                (p.estatus_poliza || p.estatus || '').toLowerCase() !== 'anulada' && 
                (p.estatus_poliza || p.estatus || '').toLowerCase() !== 'anulado'
            );

            // 🛡️ SEGURIDAD DE DATOS: Si es Agente, solo puede ver sus propias pólizas
            if (isAgent && currentUser?.agentId) {
                allActivePolicies = allActivePolicies.filter(p => p.id_agente === currentUser.agentId);
                console.log(`🔒 Filtro de seguridad aplicado: Mostrando solo pólizas del agente ${currentUser.agentId}`);
            }

            // 3. Aplicar filtro de TIEMPO
            if (filter === 'vencidas') {
                policiesToShow = allActivePolicies.filter(p => new Date(p.fecha_vencimiento) < today);
            } else if (filter === 'vigentes') {
                policiesToShow = allActivePolicies.filter(p => new Date(p.fecha_vencimiento) >= today);
            } else if (filter !== 'all') {
                const days = parseInt(filter.replace('d', ''));
                const futureDate = new Date(today);
                futureDate.setDate(today.getDate() + days);
                policiesToShow = allActivePolicies.filter(p => {
                    const vencimiento = new Date(p.fecha_vencimiento);
                    return vencimiento >= today && vencimiento <= futureDate;
                });
            } else {
                policiesToShow = allActivePolicies;
            }

            // 4. Aplicar filtros cruzados (Solo efectivos si hay valores en los selectores)
            policiesToShow = policiesToShow.filter(p => {
                const grupoActual = localDatabase.agentes[p.id_agente]?.grupo || 'N/A';
                
                const matchesAgente = filterAgente === 'all' || p.id_agente === filterAgente;
                const matchesAseguradora = filterAseguradora === 'all' || p.id_aseguradora === filterAseguradora;
                const matchesGrupo = filterGrupo === 'all' || grupoActual === filterGrupo;

                return matchesAgente && matchesAseguradora && matchesGrupo;
            });

            const container = document.getElementById('policy-alerts-table');
            if (!container) return;
            container.innerHTML = '';

            if (policiesToShow.length === 0) {
                container.innerHTML = `<p class="alert info">No hay pólizas que cumplan con el filtro seleccionado.</p>`;
                return;
            }

            // 5. Invocamos al motor genérico centralizado para segmentar de 15 en 15
            Ut.renderizarListaSegmentada({
                contenedor: container,
                datos: policiesToShow,
                cabeceras: [
                    '<input type="checkbox" id="select-all-renewals">',
                    'ID Póliza',
                    'Grupo',
                    'ID Agente',
                    'Cliente',
                    'Aseguradora',
                    'Ramo',
                    'Vencimiento',
                    'Estatus',
                    'Días',
                    'Acciones'
                ],
                tamanoBloque: 15, // 💡 Bloque dinámico optimizado para auditoría de contratos
                
                // Mapeo preciso de cada fila basándonos en tu código original
                renderFila: (p) => {
                    const clientName = localDatabase.clientes[p.id_cliente]?.nombre_completo || p.id_cliente;
                    const insurerName = localDatabase.aseguradoras[p.id_aseguradora]?.nombre || p.id_aseguradora;
                    const status = p.estatus_poliza || p.estatus || 'Vigente';
                    const daysUntilExpiration = Ut.getDaysUntilExpiration(p.fecha_vencimiento);
                    const grupo = localDatabase.agentes[p.id_agente]?.grupo || 'N/A';
                    const estiloDias = daysUntilExpiration < 0 ? 'font-weight: bold; color: red;' : 'font-weight: bold;';

                    return `
                        <td><input type="checkbox" class="renewal-checkbox" data-policy-id="${p.id_poliza}"></td>
                        <td>${p.id_poliza}</td>
                        <td>${grupo}</td>
                        <td>${p.id_agente}</td>
                        <td>${clientName}</td>
                        <td>${insurerName}</td>
                        <td>${p.ramo}</td>
                        <td>${p.fecha_vencimiento}</td>
                        <td><span class="status-badge">${status}</span></td>
                        <td style="${estiloDias}">${daysUntilExpiration}</td>
                        <td>
                            <div class="actions-container">
                                <button class="icon-btn view-btn action-trigger" title="Ver" data-action="view" data-id="${p.id_poliza}">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="icon-btn cancel-btn action-trigger" title="Anular" data-action="cancel" data-id="${p.id_poliza}">
                                    <i class="fas fa-ban"></i>
                                </button>
                                <button class="icon-btn success-btn action-trigger" title="Renovar" data-action="renew" data-id="${p.id_poliza}">
                                    <i class="fas fa-sync-alt"></i>
                                </button>
                            </div>
                        </td>
                    `;
                },
                
                // Sincronización de listeners y checkboxes maestros por cada bloque inyectado
                alAsignarListeners: (filasNuevas) => {
                    // A. Si el checkbox maestro ya estaba marcado, las filas nuevas heredan la selección
                    const masterCb = document.getElementById('select-all-renewals');
                    if (masterCb && masterCb.checked) {
                        filasNuevas.forEach(fila => {
                            const cb = fila.querySelector('.renewal-checkbox');
                            if (cb) cb.checked = true;
                        });
                    }

                    // B. Re-vincular el evento de cambio al checkbox maestro si acaba de ser inyectado por el motor
                    if (masterCb && !masterCb.dataset.listenerAsignado) {
                        masterCb.dataset.listenerAsignado = "true";
                        masterCb.addEventListener('change', (e) => {
                            document.querySelectorAll('.renewal-checkbox').forEach(cb => {
                                cb.checked = e.target.checked;
                            });
                        });
                    }

                    // C. Acoplamos de forma segura tu Listener Delegado original sobre la nueva estructura de la tabla
                    const tablaDinamica = container.querySelector('table');
                    if (tablaDinamica && !tablaDinamica.dataset.listenerDelegadoAsignado) {
                        tablaDinamica.dataset.listenerDelegadoAsignado = "true";
                        tablaDinamica.addEventListener('click', async (e) => {
                            const btn = e.target.closest('.action-trigger');
                            if (!btn) return;

                            const action = btn.dataset.action;
                            const policyId = btn.dataset.id;

                            if (action === 'view') {
                                showPolicyDetails(policyId);
                            } else if (action === 'cancel') {
                                await cancelPolicy(policyId);
                            } else if (action === 'renew') {
                                await renewPolicy(policyId);
                            }
                        });
                    }
                }
            });
        }

        export async function populatePolicyAlertFilters() {
            console.log("🚀 Ejecutando populatePolicyAlertFilters...");

            // 1. Obtención del usuario desde AuthService
            const currentUser = AuthService.getCurrentUser(); 
            
            if (!currentUser) {
                console.error("❌ No se encontró usuario activo.");
                return;
            }

            // 2. Normalización del Rol (Convertir a minúsculas para comparar)
            const userRole = (currentUser.role || "").toLowerCase().trim();
            console.log("👤 Rol detectado y normalizado:", userRole);

            // 3. Validación de permisos
            if (userRole !== 'admin' && userRole !== 'administrador') {
                console.warn("ℹ️ El usuario no tiene permisos de administrador. Filtros omitidos.");
                return;
            }

            console.log("🚀 Acceso concedido: Poblando filtros para Administrador...");

            // 4. Verificación de la base de datos local
            if (!localDatabase.polizas || Object.keys(localDatabase.polizas).length === 0) {
                console.error("❌ localDatabase.polizas está vacío.");
                return;
            }

            const policies = Object.values(localDatabase.polizas);
            
            // 5. Extracción de IDs únicos
            const agentesIds = [...new Set(policies.map(p => p.id_agente))].filter(Boolean).sort();
            const aseguradorasIds = [...new Set(policies.map(p => p.id_aseguradora))].filter(Boolean).sort();
            
            // Mapeo de grupos únicos (Agregando validación de existencia del agente)
            const grupos = [...new Set(agentesIds.map(id => localDatabase.agentes?.[id]?.grupo))].filter(Boolean).sort();

            // 6. Referencias al DOM
            const selectAseguradora = document.getElementById('admin-filter-aseguradora');
            const selectAgente = document.getElementById('admin-filter-agente');
            const selectGrupo = document.getElementById('admin-filter-grupo');

            // 7. Llenado de Aseguradoras
            if (selectAseguradora) {
                selectAseguradora.innerHTML = '<option value="all">Todas las Aseguradoras</option>';
                aseguradorasIds.forEach(id => {
                    const nombre = localDatabase.aseguradoras?.[id]?.nombre || id;
                    const option = document.createElement('option');
                    option.value = id;
                    option.textContent = nombre;
                    selectAseguradora.appendChild(option);
                });
            }

            // 8. Llenado de Agentes
            if (selectAgente) {
                selectAgente.innerHTML = '<option value="all">Todos los Agentes</option>';
                agentesIds.forEach(id => {
                    const nombre = localDatabase.agentes?.[id]?.nombre || id;
                    const option = document.createElement('option');
                    option.value = id;
                    option.textContent = `${nombre} (${id})`;
                    selectAgente.appendChild(option);
                });
            }

            // 9. Llenado de Grupos
            if (selectGrupo) {
                selectGrupo.innerHTML = '<option value="all">Todos los Grupos</option>';
                grupos.forEach(g => {
                    const option = document.createElement('option');
                    option.value = g;
                    option.textContent = g;
                    selectGrupo.appendChild(option);
                });
            }
        }

        // 1. ANULAR (Cierra el ciclo de la póliza)

        // --- Lógica de Anulación ---
        export async function cancelPolicy(policyId) {
            if (!confirm(`⚠️ ¿Está seguro de que desea ANULAR la póliza ${policyId}?`)) return;

            try {
                const policy = localDatabase.polizas[policyId];
                if (policy) {
                    policy.estatus_poliza = 'Anulada';
                    policy.estatus = 'Anulada';
                    
                    await DataService.savePolicy(policy);
                    if (DtMg.saveDataToLocalStorage) await DtMg.saveDataToLocalStorage();

                    Ut.showMessage('warning', `La póliza ${policyId} ha sido marcada como ANULADA.`);
                    renderUpcomingRenewals(); 
                }
            } catch (error) {
                Ut.showMessage('error', 'Error al intentar anular la póliza.');
            }
        }

        // 2. RENOVAR (Te lleva al formulario con los datos)

        // --- Lógica de Renovación (Archiva la actual y actualiza fechas) ---
        export async function renewPolicy(policyId) {
            const originalPolicy = localDatabase.polizas[policyId];
            if (!originalPolicy) return;

            // Validación: No renovar anuladas
            if ((originalPolicy.estatus_poliza || '').toLowerCase() === 'anulada') {
                Ut.showMessage('error', 'No se puede renovar una póliza anulada.');
                return;
            }

            if (!confirm(`¿Confirmar renovación de la póliza ${policyId}? Se archivará el registro actual en el histórico.`)) return;

            // 🚩 PERSISTENCIA: Ocultar el formulario de nueva póliza si está abierto
            const addSection = document.getElementById('policies-add-content');
            if (addSection) addSection.style.display = 'none';

            try {
                // PASO 1: Archivar en Histórico
                const historicId = `${policyId}_HIST_${Date.now()}`;
                if (!localDatabase.polizasHistoricas) localDatabase.polizasHistoricas = {};
                
                localDatabase.polizasHistoricas[historicId] = {
                    ...JSON.parse(JSON.stringify(originalPolicy)),
                    estatus: 'Renovada',
                    estatus_poliza: 'Renovada',
                    fecha_registro_historial: new Date().toISOString()
                };

                // PASO 2: Actualizar Póliza Actual (Nuevo Ciclo +1 Año)
                const oldVenc = new Date(originalPolicy.fecha_vencimiento);
                const newVenc = new Date(oldVenc);
                newVenc.setFullYear(oldVenc.getFullYear() + 1);

                originalPolicy.fecha_inicio = originalPolicy.fecha_vencimiento;
                originalPolicy.fecha_vencimiento = newVenc.toISOString().split('T')[0];
                originalPolicy.estatus = 'Vigente';
                originalPolicy.estatus_poliza = 'Vigente';


                // 🚀 AJUSTE DE SEGURIDAD PARA COLECTIVAS
                // Solo entramos si la propiedad existe, es un array y tiene elementos
                if (originalPolicy.certificados && Array.isArray(originalPolicy.certificados) && originalPolicy.certificados.length > 0) {
                    const totalOriginal = originalPolicy.certificados.length;
                    
                    // Filtramos para mantener solo los activos
                    const certificadosActivos = originalPolicy.certificados.filter(cert => 
                        (cert.estatus_certificado || '').toLowerCase() === 'activo'
                    );

                    console.log(`Renovación Colectiva: ${totalOriginal} certificados encontrados, ${certificadosActivos.length} activos serán migrados.`);
                    // Solo actualizamos el array si hubo cambios o para asegurar la limpieza
                    originalPolicy.certificados = certificadosActivos;
                    
                    console.log(`Renovación Colectiva: Se migraron ${certificadosActivos.length} de ${totalOriginal} certificados.`);
                } else {
                    console.log("Póliza sin certificados o individual: Saltando limpieza de certificados.");
                }


 
                // Reset de recibo para el nuevo año de vigencia
                originalPolicy.numero_recibo = '';
                originalPolicy.recibo_monto = '';
                originalPolicy.estatus_recibo = 'Pendiente';
                originalPolicy.fecha_estatus_recibo = 'N/A';

                // PASO 3: Guardar Cambios
                await DataService.savePolicy(originalPolicy);
                if (DtMg.saveDataToLocalStorage) await DtMg.saveDataToLocalStorage();
                
                Ut.showMessage('success', `Póliza ${policyId} renovada hasta ${originalPolicy.fecha_vencimiento}`);
                
                // Refrescar tabla automáticamente
                renderUpcomingRenewals();

            } catch (error) {
                console.error("Error en renovación:", error);
                Ut.showMessage('error', 'Error en el proceso de renovación.');
            }
        }


        //------------------- Mantenimiento de pólizas ---------------------------------

        export async function initializePolicyForm() {
            console.log("🚀 Inicializando Formulario de Póliza...");
            
            try {
                // 1. Actualizar opciones de los selectores (Clientes, Agentes, etc.)
                await Ut.updateSelectOptions();

                // --- NUEVA LÍNEA ---
                setupQuickClientIntegration(); 
                // -----------------

                const form = document.getElementById('add-policy-form');
                const typeSelect = document.getElementById('policy-type');
                const collectiveSection = document.getElementById('collective-policy-info');
                const individualCertGroup = document.getElementById('individual-cert-id')?.closest('.form-group');

                if (form) {
                    form.reset(); // Limpia los datos previos
                }

                if (typeSelect) {
                    // Forzamos la limpieza de cualquier listener viejo clonando el nodo (opcional pero seguro)
                    // y asignamos la lógica de visibilidad:
                    typeSelect.onchange = () => {
                        const isCollective = typeSelect.value === 'Colectiva';
                        console.log("🎯 Cambio detectado:", typeSelect.value);

                        if (collectiveSection) {
                            collectiveSection.style.display = isCollective ? 'block' : 'none';
                        }
                        if (individualCertGroup) {
                            individualCertGroup.style.display = isCollective ? 'none' : 'block';
                        }
                    };

                    // 🔥 CRÍTICO: Disparar el evento manualmente para que 
                    // al abrir el formulario se oculte la carga masiva (ya que por defecto es Individual)
                    typeSelect.onchange();
                }

                // Cambiar a la pestaña visualmente
                Ut.switchTab('policies-add-content', 'policies-add-tab');

            } catch (error) {
                console.error("❌ Error al inicializar el formulario:", error);
            }
        }


        // 8_Policy.mjs

        /**
         * Configura el modal de registro rápido de clientes dentro del flujo de pólizas.
         */
        export function setupQuickClientIntegration() {
            const btnOpen = document.getElementById('btn-quick-add-client');
            const modal = document.getElementById('quick-client-modal');
            const quickForm = document.getElementById('quick-client-form');

            if (btnOpen) {
                btnOpen.onclick = () => modal.style.display = 'flex';
            }

            if (quickForm) {
                quickForm.onsubmit = async (e) => {
                    e.preventDefault();
                    
                    const newClient = {
                        id_cliente: document.getElementById('q-client-id').value.trim(),
                        nombre: document.getElementById('q-client-name').value.trim(),
                        telefono: document.getElementById('q-client-phone').value.trim(),
                        email: document.getElementById('q-client-email').value.trim(),
                        direccion: document.getElementById('q-client-address').value.trim(),
                        fecha_creacion: new Date().toISOString().split('T')[0]
                    };

                    try {
                        // 1. Validar si ya existe (usando tu lógica de DataService)
                        const clientesExistentes = await DataService.getClientes();
                        if (clientesExistentes[newClient.id_cliente]) {
                            Ut.showMessage('error', 'Este ID de cliente ya está registrado.');
                            return;
                        }

                        // 2. Guardar en la base de datos persistente
                        localDatabase.clientes[newClient.id_cliente] = newClient;
                        if (DtMg.saveDataToLocalStorage) await DtMg.saveDataToLocalStorage();

                        // 3. Actualizar el selector de la póliza y seleccionar al nuevo cliente
                        await Ut.updateSelectOptions(); // Refresca todos los selects
                        
                        const policyClientSelect = document.getElementById('policy-client');
                        if (policyClientSelect) {
                            policyClientSelect.value = newClient.id_cliente;
                        }

                        // 4. Limpiar y cerrar
                        quickForm.reset();
                        //closeQuickClientModal();
                        //modal.style.display = 'none';
                        document.getElementById('quick-client-modal').style.display = 'none';
                        Ut.showMessage('success', `Cliente ${newClient.nombre} añadido y seleccionado.`);

                    } catch (error) {
                        console.error("Error en registro rápido:", error);
                        Ut.showMessage('error', 'No se pudo registrar el cliente.');
                    }
                };
            }
        }

        export function closeQuickClientModal() {
            const modal = document.getElementById('quick-client-modal');
            if (modal) {
                modal.style.display = 'none';
                document.getElementById('quick-client-form').reset();
            }
        }


                // REEMPLAZA TU FUNCIÓN handlePolicyFormSubmit(event) con este código
        export async function handlePolicyFormSubmit(event) {
            event.preventDefault();
            const form = event.target;
            
            // 1. Identificación básica
            const existingId = form.elements['policy-id'].value;
            const policyType = form.elements['policy-type'].value;

            // 2. Lógica de Agente (Búsqueda en localDatabase)
            const selectedValue = form.elements['policy-agent'].value;
            const agentes = localDatabase.agentes;
            
            let agenteEncontrado = agentes[selectedValue]; 
            if (!agenteEncontrado) {
                agenteEncontrado = Object.values(agentes).find(a => 
                    a.id_agente === selectedValue || a.id === selectedValue
                );
            }

            if (!agenteEncontrado) {
                Ut.showMessage('error', 'Agente no válido. Seleccione uno de la lista.');
                return;
            }

            // 3. CONSTRUCCIÓN DEL OBJETO COMPLETO
            const policy = {
                id_poliza: existingId || Ut.generateUniqueId('P'),
                tipo_poliza: policyType,
                id_cliente: form.elements['policy-client'].value,
                id_aseguradora: form.elements['policy-insurer'].value,
                ramo: form.elements['policy-ramo'].value.trim().toUpperCase(),
                
                id_agente: agenteEncontrado.id_agente,
                agente: agenteEncontrado.nombre,

                fecha_registro: new Date(),
                fecha_inicio: form.elements['policy-start-date'].value,
                fecha_vencimiento: form.elements['policy-end-date'].value,
                prima: parseFloat(form.elements['policy-premium'].value) || 0,
                comision_pct: parseFloat(form.elements['policy-commission'].value) || 0,

                numero_recibo: form.elements['policy-receipt-number'].value,
                recibo_monto: parseFloat(form.elements['policy-receipt-amount'].value) || 0,
                recibo_estatus: form.elements['policy-receipt-status'].value,
                fecha_estatus_recibo: form.elements['policy-receipt-status-date'].value,
                
                estatus: 'Vigente', 
                
                id_licencia_individual: form.elements['individual-cert-id']?.value || '',
                observaciones: form.elements['policy-notes'].value,
                certificados: [], 
                fecha_registro: new Date().toISOString()
            };

            // 4. PROCESAMIENTO DE COLECTIVOS (CSV)
            if (policyType === 'Colectiva') {
                const fileInput = document.getElementById('collective-file-upload');
                if (fileInput && fileInput.files[0]) {
                    try {
                        const csvText = await Ut.readFileAsText(fileInput.files[0]);
                        // Nota: Asegúrate de que esta función esté disponible en el scope
                        policy.certificados = parseCollectivePolicyCsv(csvText);
                        console.log(`✅ Certificados cargados: ${policy.certificados.length}`);
                    } catch (err) {
                        console.error("Error al procesar CSV:", err);
                        Ut.showMessage('error', 'Error al leer el archivo de certificados.');
                    }
                }
            }

            // 5. GUARDADO Y LIMPIEZA
            try {

                // A. Guardar la póliza
                await DataService.savePolicy(policy);

                // B. 🆕 REGISTRAR EL RECIBO INICIAL EN COBRANZA
                // Esto hace que aparezca en la tabla de "Recibos y Cobranza" al consultar
                const reciboInicial = {
                    id_recibo: Ut.generateUniqueId('R'), // ID único para cobranza
                    id_poliza: policy.id_poliza,    // El ID que vincula ambos
                    numero_recibo: policy.numero_recibo || `REC-${policy.id_poliza}`,
                    recibo_monto: policy.recibo_monto || policy.prima,
                    recibo_estatus: policy.recibo_estatus || 'Pendiente',
                    fecha_estatus_recibo: policy.fecha_estatus_recibo || policy.fecha_inicio,
                    // Datos adicionales para reportes de cobranza
                    id_cliente: policy.id_cliente,
                    id_aseguradora: policy.id_aseguradora,
                    agente: policy.agente,
                    ramo: policy.ramo,
                    
                    agent_paidCom_st: "Pendiente",
                    agent_paidmentcomision: 0,
                    agent_paidmentcomision_pct: window.data.agentes[policy.id_agente].agent_paidmentcomision_pct || 0,
                    comision_pct: policy.comision_pct || 0,
                    estatus: 'Vigente',
                    fecha_agent_paidCom_st: policy.fecha_estatus_recibo,

                    fecha_inicio: form.elements['policy-start-date'].value || policy.fecha_inicio,
                    id_agente: policy.id_agente,

                    tipo_poliza: policy.tipo_poliza,


                };

                // Guardamos en la tabla de recibos global
                await DataService.saveRecibo(reciboInicial);


                // --- PROCESO DE LIMPIEZA PARA NUEVA CARGA ---
                form.reset();
                
                // Limpiamos manualmente el ID de póliza para generar uno nuevo en la siguiente carga
                if (document.getElementById('policy-id')) {
                    document.getElementById('policy-id').value = '';
                }
                
                // Reset visual de secciones condicionales (Colectiva vs Individual)
                const collectiveSection = document.getElementById('collective-policy-info');
                if (collectiveSection) collectiveSection.style.display = 'none';

                const individualSection = document.getElementById('individual-cert-container');
                if (individualSection) individualSection.style.display = 'block';

                // Feedback al usuario - Permanecemos en la misma vista
                Ut.showMessage('success', `Póliza ${policy.id_poliza} guardada con éxito (Vigente).`);
                console.log("✅ Póliza guardada. El formulario se ha reseteado para una nueva carga.");
                
                // IMPORTANTE: No llamamos a Principal.switchTab() ni a renderPoliciesTable()
                // Esto garantiza que la tabla NO se vea hasta que el usuario haga clic en el botón de navegación.

            } catch (error) {
                console.error("❌ Error crítico al guardar:", error);
                Ut.showMessage('error', 'No se pudo guardar la póliza en la base de datos.');
            }



        }

        /**
         * Carga el formulario con los datos de la póliza para edición.
         * @param {string} policyId ID de la póliza a editar.
         */
        export async function editPolicy(policyId) {

            // ⭐️ Agregue una llamada si tiene que cargar las opciones dinámicamente ⭐️
            //await populatePolicyFormSelects(); // Descomente si usa esta función
            
            const cleanPolicyId = (policyId || '').trim(); 

            // 1. Obtener los datos de la póliza de DataService
            // ⚠️ NOTA: El DataService.getPolizas() está devolviendo un ARRAY, no un objeto/mapa.
            const polizasArray = await DataService.getPolizas();
            
            // ⭐️ CORRECCIÓN CRÍTICA: Buscar la póliza dentro del array ⭐️
            // Usamos .find() para encontrar el elemento (objeto) cuya propiedad id_poliza
            // coincida con el ID que estamos buscando.
            const policy = polizasArray.find(p => p.id_poliza === cleanPolicyId);

            if (!policy) {
                Ut.showMessage('error', `Póliza #${cleanPolicyId} no encontrada en la base de datos.`);
                return;
            }

            // El resto de su lógica de llenado del formulario ahora se ejecutará correctamente
            // ya que 'policy' es un objeto definido.

            // Cambiar a la pestaña de "Añadir Póliza" (donde está el formulario de edición)
            Ut.switchTab('policies-add-content', 'policies-add-tab'); 
            
            const form = document.getElementById('add-policy-form');
            console.log("editPolicy policy.agent= ",policy.agente)

            
            if (form) {
                const policyType = policy.tipo_poliza || policy.tipo || 'Individual';
                
                // 1. Precargar el campo ID (CLAVE para el modo edición)
                document.getElementById('policy-id').value = policy.id_poliza;
                // 2. Llenar campos con los datos de la póliza
                form.elements['policy-type'].value = policyType;
                form.elements['policy-client'].value = policy.id_cliente; 
                form.elements['policy-insurer'].value = policy.id_aseguradora; 
                form.elements['policy-ramo'].value = (policy.ramo || '').trim();
                form.elements['policy-agent'].value = policy.id_agente || '';
                form.elements['policy-start-date'].value = policy.fecha_inicio; 
                form.elements['policy-end-date'].value = policy.fecha_vencimiento; 
                
                // Valores numéricos (convertidos a string)
                form.elements['policy-premium'].value = (policy.prima || 0).toString();
                form.elements['policy-commission'].value = (policy.comision_pct || 0).toString();
                
                // Recibos
                form.elements['policy-receipt-number'].value = policy.numero_recibo || '';
                form.elements['policy-receipt-amount'].value = (policy.recibo_monto || 0).toString();
                form.elements['policy-receipt-status'].value = policy.recibo_estatus || 'Pendiente';
                form.elements['policy-receipt-status-date'].value = policy.recibo_fecha_estatus || '';

                // Rellenar ID de Certificado Individual
                const individualCertIdInput = document.getElementById('individual-cert-id');
                if (policyType === 'Individual' && individualCertIdInput) {
                    individualCertIdInput.value = policy.certificado_id || '';
                }

                document.getElementById('policy-notes').value = policy.notas || '';

                // 3. Cambiar el texto del botón
                const submitBtn = form.querySelector('button[type="submit"]');
                if (submitBtn) {
                    submitBtn.textContent = `Actualizar Póliza #${policy.id_poliza}`;
                }
                
                Ut.showMessage('info', `Póliza #${policy.id_poliza} cargada para edición.`);
            } else {
                console.error("Error: Formulario de póliza 'add-policy-form' no encontrado.");
            }
        }

        /**
         * Lógica para eliminar una póliza (ahora usa DataService).
         */

        export async function deletePolicy(polizaId) {
            if (!confirm('¿Está seguro de que desea eliminar la Póliza ' + polizaId + '? Esta acción es irreversible.')) {
                return;
            }

            const currentUser = AuthService.getCurrentUser();
            // Obtenemos el array actualizado
            const polizasArray = await DataService.getPolizas();
            const poliza = polizasArray.find(p => p.id_poliza === polizaId);

            if (!poliza) {
                Ut.showMessage('danger', `Póliza ${polizaId} no encontrada.`);
                return;
            }
            
            // Verificación de seguridad
            const isOwner = poliza.id_agente === currentUser.agentId; 
            if (currentUser.role !== 'ADMIN' && !isOwner) {
                Ut.showMessage('danger', 'Acceso Denegado: Solo el Administrador o el agente propietario pueden eliminar esta póliza.');
                return;
            }

            try {
                // Filtrar el array para quitar la póliza
                const nuevasPolizas = polizasArray.filter(p => p.id_poliza !== polizaId);
                
                // Guardar el nuevo estado (Asegúrate que DataService tenga este método o usa DtMg)
                localDatabase.polizas = nuevasPolizas; 
                await DtMg.saveDataToLocalStorage();
                
                // Refrescar la UI
                await renderPoliciesTable(); 
                Ut.showMessage('success', `Póliza ${polizaId} eliminada exitosamente.`);
            } catch (error) {
                console.error("Error al eliminar póliza:", error);
                Ut.showMessage('danger', 'Error al eliminar la póliza.');
            }
        }

        //Calcula el estatus de vigente o vencido
        export function calculatePolicyStatus(endDate) {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const vencimiento = new Date(endDate);
                    vencimiento.setHours(0, 0, 0, 0);

                    if (vencimiento < today) {
                        return 'Vencido';
                    } else {
                        return 'Vigente';
                    }
        }

        /**
         * Anula una póliza y su recibo, y actualiza la fecha de estatus.
         * @param {string} policyId El ID de la póliza a anular.
         */
        export function voidPolicy(policyId) {
            // Confirmación del usuario para evitar anulaciones accidentales
            if (!confirm('¿Estás seguro de que deseas anular esta póliza? Esta acción es irreversible.')) {
                return; // Si el usuario cancela, la función se detiene
            }

            const policy = data.polizas[policyId];

            if (!policy) {
                Ut.showMessage('error', `Póliza con ID '${policyId}' no encontrada.`);
                return;
            }

            // Establecemos el nuevo estatus para la póliza y el recibo
            policy.estatus = 'Anulado';
            
            // Verificamos si la póliza es colectiva y anulamos sus certificados
            if (policy.tipo === 'Colectiva' && policy.certificados) {
                policy.certificados.forEach(cert => {
                    cert.estatus = 'Anulado';
                });
            } else {
                policy.estatus_recibo = 'Anulado';
            }

            // Obtenemos la fecha actual en formato YYYY-MM-DD
            const today = new Date();
            const todayFormatted = today.toISOString().split('T')[0];
            policy.fecha_estatus_recibo = todayFormatted;

            // Vuelve a renderizar la tabla para mostrar los cambios
            renderUpcomingRenewals();

            // Muestra un mensaje de éxito al usuario
            Ut.showMessage('success', `La póliza '${policyId}' ha sido anulada con éxito.`);
        }

        /**
         * Muestra una ventana modal (o un área de detalle) con la información de la póliza,
         * incluyendo un control para actualizar el estatus del recibo.
         * @param {string} policyId - ID de la póliza a mostrar.
         */

        export async function showPolicyDetails(policyId) {
            // 1. Obtener la póliza y datos relacionados de forma asíncrona
            const poliza = await DataService.getPolizaById(policyId);
            
            if (!poliza) {
                Ut.showMessage('danger', `Póliza con ID ${policyId} no encontrada.`);
                return;
            }
            
            const { id_cliente, id_aseguradora, ramo, recibo_estatus, fecha_vencimiento, fecha_estatus_recibo, tipo_poliza, agente } = poliza;
            const primaDisplay = poliza.prima || poliza.recibo_monto || 0; 
            
            const cliente = await DataService.getClienteById(id_cliente);
            const aseguradora = await DataService.getAseguradoraById(id_aseguradora);

            // --- 🆕 NUEVO: Obtener recibos vinculados desde la BD de Recibos ---
            // Asumiendo que Rcp.getRecibosByPolicyId ya existe o filtrando manualmente:
            //const todosLosRecibos = await DataService.getRecibos();
            //const recibosVinculados = todosLosRecibos.filter(r => r.id_poliza === policyId);
            // -----------------------------------------------------------------

            // 2. Generar el contenido principal (sección inicial)
            const estatusOptions = ['Pendiente', 'Pagado', 'Anulado'];
            let statusSelectOptions = estatusOptions.map(status => 
                `<option value="${status}" ${status === recibo_estatus ? 'selected' : ''}>${status}</option>`
            ).join('');

            let detailsHtml = `
                <div class="policy-details-content">
                    <h3>Detalles de Póliza: ${policyId}</h3>
                    <p><strong>Cliente:</strong> ${cliente ? cliente.nombre : 'N/A'}</p>
                    <p><strong>Aseguradora:</strong> ${aseguradora ? aseguradora.nombre : 'N/A'}</p>
                    <p><strong>Ramo:</strong> ${ramo}</p>
                    <p><strong>Prima:</strong> $${primaDisplay ? parseFloat(primaDisplay).toFixed(2) : '0.00'}</p> 
                    <p><strong>Vencimiento:</strong> ${fecha_vencimiento}</p>
                    <p><strong>Tipo de Poliza:</strong> ${tipo_poliza}</p>
                    <p><strong>Agente (Comisionista):</strong> ${agente} </p>
                    <hr>
                </div>
            `;

            // --- 🆕 NUEVA SECCIÓN: Tabla de Recibos de la Vigencia ---

        // --- DENTRO DE showPolicyDetails ---

                // 1. Obtenemos todos los recibos desde el DataService
                const todosLosRecibos = await DataService.getRecibos(); 

                // 2. Filtramos los que pertenecen a esta póliza (policyId)
                // Convertimos a array por si vienen en formato objeto de base de datos
                const recibosVinculados = Object.values(todosLosRecibos || {})
                    .filter(r => String(r.id_poliza) === String(policyId));

            detailsHtml += `
                <div class="detail-section mt-4">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <h4><i class="fas fa-file-invoice-dollar"></i> Recibos y Cobranza</h4>
                        <button class="button-primary btn-add-new-receipt" data-policy-id="${policyId}" style="padding: 5px 10px; font-size: 12px;">
                            + Nuevo Recibo
                        </button>
                    </div>
                    <table class="table-mini mt-2" style="width: 100%; border-collapse: collapse; font-size: 0.9rem;">
                        <thead>
                            <tr style="background-color: var(--primary-light); text-align: left;">
                                <th>Recibo #</th>
                                <th>F. Estatus</th>
                                <th>Monto</th>
                                <th>Estatus</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${recibosVinculados.length > 0 ? 
                                recibosVinculados.map(r => `
                                <tr style="border-bottom: 1px solid #eee;">
                                    <td>${r.numero_recibo || 'S/N'}</td>
                                    
                                    <td>${r.fecha_estatus_recibo ||  '---'}</td>
                                    
                                    <td>$${parseFloat(r.recibo_monto || r.prima_neta || r.prima || 0).toFixed(2)}</td>
                                    
                                    <td>
                                        <span class="badge ${r.recibo_estatus === 'Pagado' ? 'badge-success' : 'badge-warning'}">
                                            ${r.recibo_estatus || 'Pendiente'}
                                        </span>
                                    </td>
                                </tr>
                            `).join('') : 
                            '<tr><td colspan="4" style="text-align:center; padding: 10px;">No hay recibos registrados en la base de datos de cobranza.</td></tr>'
                            }
                        </tbody>
                    </table>
                    <hr>
                </div>
            `;

            // 3. LÓGICA CONDICIONAL PARA CERTIFICADOS
            if (poliza.tipo_poliza === 'Colectiva' && Array.isArray(poliza.certificados) && poliza.certificados.length > 0) {
                const certificateActionGenerator = (cert) => `
                    <button class="view-cert-btn" data-policy-id="${policyId}" data-cert-id="${cert.id_certificado}">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="void-cert-btn" data-policy-id="${policyId}" data-cert-id="${cert.id_certificado}">
                        <i class="fas fa-ban"></i>
                    </button>
                    <button class="delete-cert-btn" data-policy-id="${policyId}" data-cert-id="${cert.id_certificado}">
                        <i class="fas fa-trash"></i>
                    </button>
                `;
                
                detailsHtml += `
                    <div class="detail-section mt-4">
                        <h4>Certificados Asociados (${poliza.certificados.length})</h4>
                        ${Ut.renderDataArrayTable(poliza.certificados, CERTIFICATE_COLUMN_MAP, certificateActionGenerator)}
                    </div>
                `;
            } 

            // 4. INYECCIÓN FINAL
            const detailContentContainer = document.getElementById('policy-detail-content');
            const backButton = document.getElementById('back-to-policies-list-btn');

            if (detailContentContainer) {
                detailContentContainer.innerHTML = detailsHtml; 
                
                if (backButton) {
                    backButton.onclick = () => {
                        Ut.switchSection('policies-section'); 
                    };
                }
                
                Ut.switchSection('policy-detail-section'); 
            } else {
                Ut.showMessage('danger', 'Error de UI: No se encontró el contenedor #policy-detail-content.');
            }
        }


        // 8_Policy.mjs
        export function parseCollectivePolicyCsv(csv) {
            console.log("🚀 Procesando CSV para póliza colectiva...");
            const lines = csv.split(/\r?\n/).filter(line => line.trim() !== '');
            if (lines.length < 2) return [];

            const headers = lines[0].split(',').map(h => h.trim());
            const certificados = [];
            const fechaHoy = new Date().toISOString().split('T')[0];

            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(v => v.trim());
                const certRaw = {};
                headers.forEach((h, idx) => certRaw[h] = values[idx]);

                certificados.push({
                    id_certificado: certRaw.id_certificado || `CERT-${Date.now()}-${i}`,
                    nombre_asegurado: certRaw.nombre_asegurado || 'Sin Nombre',
                    fecha_inicio: certRaw.fecha_inicio,
                    fecha_vencimiento: certRaw.fecha_vencimiento,
                    monto_asegurado: parseFloat(certRaw.monto_asegurado) || 0,
                    // ⭐️ CAMPOS SOLICITADOS GENERADOS EN LA CARGA ⭐️
                    recibo_estatus: 'Pendiente',//----Ojo Recien agregado
                    estatus_certificado: 'Activo',
                    fecha_estatus: fechaHoy
                });
            }
            renderPoliciesTable();
            Rcp.renderReceiptsTable();
            return certificados;
        }

        //------------------------Certificados de pólizas colectivas-------------------------//

        // NEW: Function to delete a certificate
        export function deleteCertificate(policyId, certificateId) {
            if (confirm(`¿Estás seguro de que quieres eliminar el certificado ${certificateId}? Esta acción no se puede deshacer.`)) {
                const policy = localDatabase.polizas[policyId];
                if (policy && policy.certificados) {
                    const initialLength = policy.certificados.length;
                    policy.certificados = policy.certificados.filter(cert => cert.id_certificado !== certificateId);
                    if (policy.certificados.length < initialLength) {
                        Ut.showMessage('success', `Certificado '${certificateId}' eliminado con éxito.`);
                        showPolicyDetails(policyId); // Refresca la vista de detalle
                    } else {
                        Ut.showMessage('error', `Certificado '${certificateId}' no encontrado.`);
                    }
                } else {
                    Ut.showMessage('error', `Póliza '${policyId}' no encontrada.`);
                }
            }
        }
        
        // NEW: Placeholder function for Edit certificate
        export function editCertificate(policyId, certificateId) {
            Ut.showMessage('info', `Funcionalidad de edición para el certificado ${certificateId} aún no implementada.`);
        }

        // Actualización en 8_Policy.mjs
        // 8_Policy.mjs

        export async function showCertificateDetails(policyId, certificateId) {
            console.group("🔍 Depurando Visualización de Certificado");
            console.log("ID Póliza:", policyId);
            console.log("ID Certificado:", certificateId);

            const db = window.data || localDatabase;
            const policy = db.polizas[policyId];

            if (!policy) {
                console.error("❌ Póliza no encontrada en la base de datos");
                console.groupEnd();
                return;
            }

            // Buscamos el certificado asegurando que ambos sean tratados como string
            const certificate = policy.certificados.find(c => 
                String(c.id_certificado || c.id_certificate) === String(certificateId)
            );

            if (!certificate) {
                console.error("❌ Certificado no encontrado dentro de la póliza");
                console.groupEnd();
                Ut.showMessage('error', 'Certificado no encontrado.');
                return;
            }

            // ⭐️ El punto crítico: El Contenedor ⭐️
            // Asegúrate de que este ID exista en tu modal de detalle de póliza
            const container = document.getElementById('policy-detail-content'); 
            
            if (!container) {
                console.error("❌ No se encontró el contenedor 'policy-detail-content'");
                console.groupEnd();
                return;
            }

            // Construcción del HTML
            const detailHtml = `
                <div class="certificate-info-card" style="background: #f8f9fa; border-left: 5px solid var(--primary-color); padding: 15px; margin-top: 15px; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h4 style="margin:0; color:var(--primary-color);">Detalle del Certificado</h4>
                        <button onclick="this.closest('.certificate-info-card').remove()" class="btn-close-small">×</button>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 0.9rem;">
                        <p><strong>ID:</strong> ${certificate.id_certificado || certificate.id_certificate}</p>
                        <p><strong>Asegurado:</strong> ${certificate.nombre_asegurado}</p>
                        <p><strong>Monto:</strong> $${(certificate.monto_asegurado || 0).toLocaleString()}</p>
                        <p><strong>Estatus:</strong> <span class="badge ${certificate.estatus_certificado === 'Activo' ? 'badge-success' : 'badge-danger'}">${certificate.estatus_certificado || 'Activo'}</span></p>
                        <p><strong>Inicio:</strong> ${certificate.fecha_inicio || 'N/A'}</p>
                        <p><strong>Vencimiento:</strong> ${certificate.fecha_vencimiento || 'N/A'}</p>
                    </div>
                </div>
            `;

            // Limpiamos cualquier detalle de certificado previo antes de insertar el nuevo
            const existingCard = container.querySelector('.certificate-info-card');
            if (existingCard) existingCard.remove();

            // Insertamos al final del contenido del detalle
            container.insertAdjacentHTML('beforeend', detailHtml);
            
            console.log("✅ Detalle inyectado con éxito");
            console.groupEnd();
        }

        // Función para Anular (Ahora con persistencia real)
        // En 8_Policy.mjs -> voidCertificate
        export function voidCertificate(policyId, certificateId) {
            const db = window.data || localDatabase;
            const policy = db.polizas[policyId];
            
            if (policy && policy.certificados) {
                const cert = policy.certificados.find(c => String(c.id_certificado) === String(certificateId));
                if (cert) {
                    cert.estatus_certificado = 'Anulado';
                    cert.fecha_estatus = new Date().toISOString().split('T')[0];

                    try {
                        localStorage.setItem('gestorCarteraData', JSON.stringify(db));
                        Ut.showMessage('success', 'Certificado anulado.');
                        showPolicyDetails(policyId);
                    } catch (e) {
                        console.error("❌ Error de Espacio:", e);
                        Ut.showMessage('danger', 'Error: No hay espacio suficiente en el navegador para guardar los cambios.');
                    }
                }
            }
        }



