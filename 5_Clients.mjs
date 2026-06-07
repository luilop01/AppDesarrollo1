
import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Crs from './6_Carriers.mjs';
import * as Agts from './7_Agents.mjs';
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";



        // --- NEW: Render Client Table ---
        export function renderClientsTab() {
            // Mapa de columnas para la tabla de clientes
            const columnMap = [
                { key: 'id', label: 'ID del Cliente' },
                { key: 'nombre', label: 'Nombre Completo' },
                { key: 'telefono', label: 'Teléfono' },
                { key: 'email', label: 'Email' },
                { key: 'direccion', label: 'Dirección' }
            ];

            // Renderiza la tabla de clientes
            Ut.renderTable('clients-view-content', data.clientes, columnMap);
        }

        //Renderiza la tabla de clientes en la sección 'clients-view-content'.
        export async function renderClientsTable() {
            console.log("Renderizando tabla segmentada de Clientes...");
            
            // 1. Obtener la referencia inicial segura para ubicar el contenedor padre
            const tbodyOriginal = document.getElementById('clients-table-body'); 
            if (!tbodyOriginal) {
                console.error("ERROR: El contenedor de la tabla de clientes ('clients-table-body') no fue encontrado.");
                return; 
            }
            
            // Buscamos el contenedor padre (donde vive la tabla) para poder inyectar la barra de búsqueda arriba
            const tableContainer = tbodyOriginal.closest('.table-responsive') || tbodyOriginal.parentElement;
            if (!tableContainer) return;

            // 2. Inyectar indicador de carga inmediato mientras leemos el LocalStorage
            tableContainer.innerHTML = `
                <div class="loading-indicator">
                    <i class="fas fa-spinner fa-spin"></i> Cargando base de datos de clientes...
                </div>
            `;

            // 3. Trabajo pesado: Descarga única de datos
            const clientes = await DataService.getClientes();
            const clientKeys = Object.keys(clientes);

            if (clientKeys.length === 0) {
                tableContainer.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No hay clientes registrados.</p>';
                return;
            }

            // Convertimos a un array y ordenamos alfabéticamente por nombre de forma inicial
            const sortedClients = clientKeys
                .map(id => clientes[id])
                .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

            // 4. Creamos la estructura fija: Barra de búsqueda reactiva y el contenedor dinámico para la segmentación
            tableContainer.innerHTML = `
                <div class="buscador-clientes-container" style="margin-bottom: 15px; display: flex; gap: 10px;">
                    <input type="text" id="input-buscar-cliente-general" class="form-control" placeholder="🔍 Buscar clientes por Cédula/RIF, Nombre, Correo o Teléfono..." style="padding: 8px 12px; width: 100%; max-width: 400px; border-radius: 6px; border: 1px solid #ccc;">
                </div>
                <div id="dinamico-tabla-clientes-general"></div>
            `;

            const contenedorTablaDinamica = document.getElementById('dinamico-tabla-clientes-general');
            const inputBuscar = document.getElementById('input-buscar-cliente-general');

            // 5. Función de filtrado local reactivo en memoria
            const filtrarYRenderizarClientes = () => {
                const termino = inputBuscar.value.toLowerCase().trim();

                // Filtramos sobre el array ya ordenado alfabéticamente
                const clientesFiltrados = sortedClients.filter(cliente => {
                    const id = (cliente.id_cliente || '').toLowerCase();
                    const nombre = (cliente.nombre || '').toLowerCase();
                    const email = (cliente.email || '').toLowerCase();
                    const telefono = (cliente.telefono || '').toLowerCase();

                    return id.includes(termino) || 
                        nombre.includes(termino) || 
                        email.includes(termino) || 
                        telefono.includes(termino);
                });

                if (clientesFiltrados.length === 0) {
                    contenedorTablaDinamica.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No se encontraron clientes que coincidan.</p>';
                    return;
                }

                // ⚡️ Invocamos tu motor genérico centralizado de utilidades
                Ut.renderizarListaSegmentada({
                    contenedor: contenedorTablaDinamica,
                    datos: clientesFiltrados,
                    cabeceras: ['ID / Cédula', 'Nombre', 'Email', 'Teléfono', 'Acciones'],
                    tamanoBloque: 10, // 💡 Bloque dinámico de 10 para máxima legibilidad de carteras extensas
                    
                    // Retornamos las celdas mapeadas con tu estructura exacta
                    renderFila: (cliente) => `
                        <td>${cliente.id_cliente}</td>
                        <td>${cliente.nombre}</td>
                        <td>${cliente.email || 'N/A'}</td>
                        <td>${cliente.telefono || 'N/A'}</td>
                        <td>
                            <button class="action-btn edit-btn" data-id="${cliente.id_cliente}" title="Ver Cliente">
                                <i class="fas fa-eye"></i> Ver Cliente
                            </button>
                            <button class="action-btn delete-btn" data-id="${cliente.id_cliente}" title="Eliminar">
                                <i class="fas fa-trash"></i>
                            </button>
                        </td>
                    `,
                    
                    // Reactivación quirúrgica de tus eventos y listeners nativos por cada bloque
                    alAsignarListeners: (filasNuevas) => {
                        filasNuevas.forEach(fila => {
                            
                            // Botón Ver / Editar Cliente
                            fila.querySelector('.edit-btn').addEventListener('click', (e) => {
                                const idCliente = e.currentTarget.getAttribute('data-id');
                                // Ejecuta la función global o local existente en tu flujo para abrir el detalle
                                if (typeof showCustomerDetails === 'function') {
                                    showCustomerDetails(idCliente);
                                } else if (typeof editCustomer === 'function') {
                                    editCustomer(idCliente);
                                } else {
                                    // Si tus listeners apuntaban a eventos delegados o funciones específicas, llamamos aquí
                                    console.log("Disparando visualización del cliente:", idCliente);
                                }
                            });

                            // Botón Eliminar Cliente
                            fila.querySelector('.delete-btn').addEventListener('click', (e) => {
                                const idCliente = e.currentTarget.getAttribute('data-id');
                                if (typeof deleteCustomer === 'function') {
                                    deleteCustomer(idCliente);
                                } else {
                                    console.log("Disparando eliminación del cliente:", idCliente);
                                }
                            });

                        });
                    }
                });
            };

            // 6. Conectamos el input para que el filtrado ocurra en tiempo real (0 milisegundos)
            inputBuscar.addEventListener('input', filtrarYRenderizarClientes);

            // Primera ejecución automática para pintar el estado inicial completo al abrir la pestaña
            filtrarYRenderizarClientes();
        }


        export async function handleAddClient(event) { // <<-- 1. Hacemos la función ASYNC
            event.preventDefault();

            const clientId = document.getElementById('client-id').value.trim();

            // Verificación para evitar la doble ejecución con datos vacíos
            if (!clientId && !document.getElementById('client-name').value.trim()) {
                console.log('Detectado intento de doble ejecución. Cancelando...');
                return;
            }

            // Validación: El ID del cliente es obligatorio
            if (!clientId) {
                Ut.showMessage('error', 'El ID del cliente es obligatorio. Por favor, ingrésalo.');
                return;
            }
            
            // CAPTURA DIRECTA Y EXPLICITA DEL ID_AGENTE DESDE EL SELECTOR
            const clientAgentElement = document.getElementById('client-agent');
            let clientAgentId = clientAgentElement ? clientAgentElement.value.trim() : '';
            
            if (!clientAgentId) {
                Ut.showMessage('error', 'Debe seleccionar un agente encargado para este cliente.');
                return;
            }
            
            try {
                // 2. LECTURA (R): Obtener clientes para la validación usando DataService
                const clientesExistentes = await DataService.getClientes(); 
                
                // 3. Validación de ID duplicado, usando la data del DataService
                if (clientesExistentes[clientId]) { 
                    Ut.showMessage('error', `Ya existe un cliente con el ID ${clientId}. Por favor, usa un ID diferente.`);
                    return;
                }
            } catch (error) {
                Ut.showMessage('error', 'Error al verificar la existencia del cliente: ' + error.message);
                return;
            }
            
            // Recolección de datos del formulario
            const clientName = document.getElementById('client-name').value.trim();
            const clientPhone = document.getElementById('client-phone').value.trim();
            const clientEmail = document.getElementById('client-email').value.trim();
            const clientAddress = document.getElementById('client-address').value.trim();

            const fecha_base= new Date().toISOString().split('T')[0];

            // Estructura actualizada con la trazabilidad garantizada del ID_AGENTE
            const newClient = {
                id_cliente: clientId,
                nombre: clientName,
                telefono: clientPhone,
                email: clientEmail,
                direccion: clientAddress,
                id_agente: clientAgentId, // ⭐️ GARANTIZADO: Almacena el código alfanumérico del agente
                fecha_creacion: fecha_base, // Usamos la fecha base para mantener consistencia en la creación
                fecha_modificacion: fecha_base // Agregamos fecha de modificación para futuras auditorías
            };
            
            try {
                // 4. CREACIÓN (C): Guardar el nuevo cliente usando DataService
                await Ut.executeDataOperation(async () => {
                    await new Promise(resolve => setTimeout(resolve, 50)); 
                    
                    // Guardamos en la réplica de base de datos en memoria
                    localDatabase.clientes[clientId] = newClient;
                    return newClient; 
                });

                // 5. Limpiar, repoblar selectores y renderizar
                document.getElementById('add-client-form').reset();
                
                // Repoblar la lista para que mantenga las reglas de bloqueo en caso de que vuelva a registrar
                await populateAgentSelectForClient();
                
                await renderClientsTable(); 
                
                Ut.showMessage('success', `Cliente '${clientName}' (${clientId}) añadido correctamente.`);
                
            } catch (error) {
                Ut.showMessage('error', 'Error al añadir el cliente: ' + error.message);
            }
        }



        /**
         * Carga el formulario con los datos del cliente para edición.
         * Esta función es llamada desde el botón 'Ver Cliente' de la tabla.
         * @param {string} clientId ID del cliente a editar.
         */
        // En 5_Clients.mjs
        export async function editClient(clientId) {
            console.log("Intentando editar cliente:", clientId); // <--- Agrega este log para depurar

            const clientesObj = await DataService.getClientes();
            const cliente = clientesObj[clientId];

            if (!cliente) {
                Ut.showMessage('error', `Cliente #${clientId} no encontrado.`);
                return;
            }

            // --- CAMBIO DE VISTA SEGURO ---
            const tablaDiv = document.getElementById('clients-view-content');
            const formularioDiv = document.getElementById('edit-client-form');

            if (tablaDiv && formularioDiv) {
                tablaDiv.style.display = 'none'; // Ocultamos la tabla
                formularioDiv.style.display = 'block'; // Forzamos mostrar el formulario
                formularioDiv.classList.add('active');
            }

            // --- RELLENAR CAMPOS ---
            // Asegúrate de que los inputs tengan el atributo name="..." igual al ID
            const form = document.getElementById('edit-client-form-element');
            form.elements['edit-client-id'].value = cliente.id_cliente;
            form.elements['edit-client-name'].value = cliente.nombre || '';
            form.elements['edit-client-id-number'].value = cliente.id_number || '';
            form.elements['edit-client-phone'].value = cliente.telefono || '';
            form.elements['edit-client-email'].value = cliente.email || '';
            form.elements['edit-client-address'].value = cliente.direccion || '';

            Ut.showMessage('info', `Cargando datos de: ${cliente.nombre}`);
        }

        // 5_Clients.mjs
        export async function handleEditClientSubmission(event) {
            const form = event.target;
            
            // Recolectamos los datos usando los atributos 'name' del HTML
            const updatedClient = {
                id_cliente: form.elements['edit-client-id'].value,
                nombre: form.elements['edit-client-name'].value,
                id_number: form.elements['edit-client-id-number'].value,
                telefono: form.elements['edit-client-phone'].value,
                email: form.elements['edit-client-email'].value,
                direccion: form.elements['edit-client-address'].value
            };

            try {
                // Actualizamos en la base de datos local
                localDatabase.clientes[updatedClient.id_cliente] = updatedClient;
                
                // Guardamos en LocalStorage (usando tu módulo DataMg)
                DtMg.saveDataToLocalStorage();
                
                Ut.showMessage('success', `Cambios guardados para ${updatedClient.nombre}`);

                // Regresamos a la vista de tabla
                document.getElementById('edit-client-form').style.display = 'none';
                document.getElementById('clients-view-content').style.display = 'block';
                
                // Refrescamos la tabla para ver los cambios
                await renderClientsTable();
                
            } catch (error) {
                console.error("Error al guardar:", error);
                Ut.showMessage('danger', 'No se pudieron guardar los cambios.');
            }
        }

        // En scripts.js, busca la función function handleSaveClientChanges()
        // COMIENZO DEL AJUSTE 5 (Función handleSaveClientChanges)

        export async function handleSaveClientChanges() { // <<-- 1. Hacemos la función ASYNC
            const clientId = document.getElementById('edit-client-id').value;
            
            try {
                // 2. LECTURA (R): Obtener el cliente original del servicio para preservar campos no editados
                const allClients = await DataService.getClientes();
                const client = allClients[clientId];
                
                if (!client) {
                    Ut.showMessage('error', `Error al actualizar: Cliente con ID ${clientId} no encontrado.`);
                    return;
                }
                
                // 3. Crear el objeto de cliente actualizado fusionando el original con los nuevos valores del formulario
                const updatedClient = {
                    ...client, // Mantenemos todos los campos originales (ej. fecha_creacion)
                    nombre: document.getElementById('edit-client-name').value.trim(),
                    // Asumimos que 'edit-client-id-number' es el campo Cédula/RUC (id_cliente en el objeto)
                    id_cliente: document.getElementById('edit-client-id-number').value.trim(), // Actualizamos el ID interno si es editable
                    telefono: document.getElementById('edit-client-phone').value.trim(),
                    email: document.getElementById('edit-client-email').value.trim(),
                    direccion: document.getElementById('edit-client-address').value.trim()
                };
                
                // 4. ACTUALIZACIÓN (U): Guardar los cambios usando DataService
                // REEMPLAZAR: saveDataToLoc();
                await DataService.saveCliente(updatedClient); 
                
                // 5. Vuelve a la vista de la tabla
                document.getElementById('edit-client-form').classList.remove('active');
                document.getElementById('clients-view-content').classList.add('active');
                
                // 6. Volver a renderizar la tabla
                // REEMPLAZAR: renderClientsTable();
                await renderClientsTable();
                
                Ut.showMessage('success', `Cliente con ID ${clientId} actualizado correctamente.`);
                
            } catch (error) {
                 Ut.showMessage('error', 'Error al guardar los cambios del cliente. Revisa la consola.');
                 console.error('Error en handleSaveClientChanges:', error);
            }
        }

        // En scripts.js, busca la función function handleDeleteClient(event)
        export async function handleDeleteClient(event) { // <<-- 1. Hacemos la función ASYNC
            // Nota: Usamos event.currentTarget.dataset.id si el botón usa data-id (como en Ajuste 4.1)
            const clientId = event.currentTarget.dataset.id; 

            if (confirm(`¿Estás seguro de que quieres eliminar al cliente con ID ${clientId}?`)) {
                
                try {
                    // 2. ELIMINACIÓN (D): Usar el DataService para eliminar
                    // REEMPLAZAR: delete data.clientes[clientId];
                    await DataService.deleteClient(clientId); 
                    
                    // 3. ELIMINAR: saveDataToLoc(); // Esto ya no es necesario.

                    // 4. Volver a renderizar la tabla
                    // REEMPLAZAR: renderClientsTable();
                    await renderClientsTable();
                    
                    Ut.showMessage('success', `Cliente con ID ${clientId} eliminado correctamente.`);

                } catch (error) {
                    Ut.showMessage('error', 'Error al eliminar el cliente. Revisa la consola.');
                    console.error('Error en handleDeleteClient:', error);
                }
            }
        }




        /**
         * Puebla dinámicamente el selector de agentes en el formulario de añadir cliente,
         * asegurando estrictamente que el 'value' sea la clave ID real del agente.
         */
        export async function populateAgentSelectForClient() {
            const agentSelect = document.getElementById('client-agent');
            if (!agentSelect) return;

            try {
                // 1. Obtener el usuario autenticado actualmente
                const currentUser = LgDf.AuthService.getCurrentUser ? LgDf.AuthService.getCurrentUser() : window.currentUser;
                
                // 2. Obtener la lista total de agentes desde el DataService
                const agentesObj = await DataService.getAgentes();
                const agentKeys = Object.keys(agentesObj);
                
                let optionsHTML = '';

                if (currentUser && currentUser.role === 'AGENTE') {
                    // Si es Agente: Solo puede asignarse a sí mismo usando su clave real (username / código agente)
                    const agentId = currentUser.username; 
                    const agente = agentesObj[agentId];
                    const nombreAgente = agente ? agente.nombre : agentId.toUpperCase();
                    
                    // Forzamos que el value sea estrictamente el ID del agente
                    optionsHTML = `<option value="${agentId}" selected>${nombreAgente}</option>`;
                    agentSelect.innerHTML = optionsHTML;
                    agentSelect.disabled = true; 
                } else {
                    // Si es Admin/Supervisor: Puede ver y seleccionar a todos los agentes activos
                    optionsHTML = '<option value="">-- Seleccione un Agente Encargado --</option>';
                    
                    agentKeys.forEach(id => {
                        const agt = agentesObj[id];
                        // IMPORTANTE: 'id' es la clave de localDatabase.agentes (ej: "A-001"), NO la posición del bucle.
                        // Si el objeto interno posee una propiedad id_agente, la usamos; si no, la clave 'id'.
                        const realAgentId = agt.id_agente || id;
                        
                        optionsHTML += `<option value="${realAgentId}">${agt.nombre || id}</option>`;
                    });
                    
                    agentSelect.innerHTML = optionsHTML;
                    agentSelect.disabled = false;
                }
            } catch (error) {
                console.error("Error al poblar el selector de agentes en clientes:", error);
                agentSelect.innerHTML = '<option value="">Error al cargar agentes</option>';
            }
        }

        export async function searchClientsForAgentChange(termino) {
            // Implementación de la búsqueda de clientes para cambio de agente
            const clientesObj = Object.values(await DataService.getClientes()); // Accedemos a la data global de clientes
            const results = clientesObj.filter(cliente => 
                cliente.nombre.toLowerCase().includes(termino.toLowerCase()) ||
                cliente.id_cliente.toLowerCase().includes(termino.toLowerCase())
            );  
            //console.log("numero de clientes: ",clientesObj.length);
            //console.log("Resultados de búsqueda para cambio de agente:", results);
            return results; // Placeholder, reemplazar con lógica real de búsqueda

        }

        export async function renderizarTablaResultados(resultados) {
        const contenedor = document.getElementById('client-AgtChg-search-results');
        
        // Validar que el contenedor exista en el DOM antes de operar
        if (!contenedor) {
            console.error("No se encontró el contenedor '#client-AgtChg-search-results' en el DOM.");
            return;
        }

        console.log("Renderizando tabla de resultados para cambio de agente. Número de resultados:", resultados.length);
        
        // 1. Si no hay resultados, mostramos un mensaje limpio
        if (resultados.length === 0) {
            contenedor.innerHTML = '<p class="text-muted">No se encontraron clientes.</p>';
            return;
        }

        // 2. Construimos la estructura de la tabla
        let htmlTabla = `
            <table class="tabla-busqueda">
            <thead>
                <tr>
                <th>ID</th>
                <th>Nombre / Razón Social</th>
                <th>Agente Actual</th> <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
        `;

        // 3. Recorremos los registros usando las propiedades REALES de tu objeto cliente
        resultados.forEach(cliente => {
            // Usamos cliente.id_cliente y cliente.id_agente según tu estructura de datos
            const idCliente = cliente.id_cliente || cliente.id; // Salvaguarda por si acaso cambia el formato
            const agenteActual = cliente.id_agente || 'Sin Agente';

            htmlTabla += `
            <tr>
                <td>${idCliente}</td>
                <td><strong>${cliente.nombre}</strong></td>
                <td>${agenteActual}</td>
                <td>
                <button type="button" class="btn-accion btn-modificar" data-id="${idCliente}">
                    ✏️ Cambio de Agente
                </button>
                </td>
            </tr>
            `;
        });

        // Cierre de la estructura
        htmlTabla += `
            </tbody>
            </table>
        `;

        // 4. Inyectamos la tabla en tu div contenedor
        contenedor.innerHTML = htmlTabla;

        // 5. Asignamos los eventos a los botones recién creados
        // Pasamos el contenedor para mapear los eventos de forma limpia
        asignarEventosAcciones(contenedor);
        }

        function asignarEventosAcciones(contenedor) {
        // Buscamos todos los botones con la clase .btn-modificar DENTRO del contenedor de la tabla
        const botones = contenedor.querySelectorAll('.btn-modificar');

        botones.forEach(boton => {
            boton.addEventListener('click', async (e) => {
            // Prevenir cualquier comportamiento por defecto si el botón está dentro de un form
            e.preventDefault(); 
            
            // Capturamos el ID del atributo data-id del botón
            const idCliente = boton.getAttribute('data-id');
            console.log("Botón presionado. Cargando datos para cliente:", idCliente);

            if (idCliente) {
                // Importamos o ejecutamos la función que llena el formulario inferior
                await abrirClienteModAgente(idCliente);
            }
            });
        });
        }


        /**
         * Abre el formulario de edición cargando los datos del cliente seleccionado.
         * @param {string|number} id - El identificador único del cliente.
         */
        /**
         * Recupera los datos del cliente y los carga en el formulario de Cambio de Agente.
         * @param {string} id - El ID del cliente a buscar (ej: 'C-013').
         */
        export async function abrirClienteModAgente(id) {
        console.log("Abriendo formulario de cambio de agente para el cliente ID:", id);

        try {
            // 1. Obtener los datos desde el servicio
            const cliente = await DataService.getClienteById(id);
            
            // 2. Validar que la respuesta sea un objeto válido con datos
            if (!cliente || Object.keys(cliente).length === 0) {
            console.warn(`No se encontraron datos para el cliente con ID: ${id}`);
            alert("No se pudo encontrar la información del cliente.");
            return;
            }

            console.log("Datos del cliente recuperados con éxito:", cliente);

            // Obtener los datos del agente asignado actual
            const agenteAsignado = await DataService.getAgenteById(cliente.id_agente);
            console.log("Agente asignado al cliente:", agenteAsignado ? agenteAsignado.nombre : "Ninguno");

            // 3. Mapear los datos del objeto en los inputs del HTML usando la estructura real
            document.getElementById("client-AgtChg-id").value    = cliente.id_cliente || id;
            document.getElementById("client-AgtChg-name").value  = cliente.nombre || "";
            
            if (agenteAsignado) {
            document.getElementById("client-AgtChg-agent").value = `${agenteAsignado.id_agente}-${agenteAsignado.nombre}`;
            } else {
            document.getElementById("client-AgtChg-agent").value = "Sin agente asignado";
            }
            
            // Resetear el selector del nuevo agente por si se usó antes
            document.getElementById("client-AgtChg-Newagent").value = "";

            // ⚡ [NUEVO PASO INTERACTIVO]: Poblamos el listado desplegable de candidatos
            // Le pasamos el id del agente actual para que la función pueda deshabilitarlo en la lista
            const idAgenteActual = cliente.id_agente;
            await cargarSelectorNuevosAgentes(idAgenteActual);


            // 4. Asegurar la visibilidad del formulario en caso de estar oculto
            const formulario = document.getElementById("client-AgtChg-form");
            if (formulario) {
            formulario.style.display = "block"; 
            }

        } catch (error) {
            console.error("Error al cargar los datos del cliente en el formulario:", error);
            alert("Ocurrió un error al procesar la solicitud del cliente.");
        }
        }

        /**
         * Obtiene todos los agentes del servicio y puebla el selector HTML.
         * @param {string} idAgenteActual - El ID del agente que ya tiene el cliente (para identificarlo).
         */
        async function cargarSelectorNuevosAgentes(idAgenteActual) {
        const selectAgente = document.getElementById('client-AgtChg-Newagent');
        if (!selectAgente) return;

        try {
            // 1. Traer todos los agentes del sistema desde tu DataService
            // Nota: Ajusta 'getAllAgentes()' al nombre real de tu método de listado
            const agentes = await DataService.getAgentes(); 

            // 2. Limpiar opciones previas manteniendo el placeholder por defecto
            selectAgente.innerHTML = '<option value="">-- Seleccione el nuevo agente --</option>';

            // 3. Poblar el selector con elementos option dinámicos
            agentes.forEach(agente => {
            const option = document.createElement('option');
            option.value = agente.id_agente;
            option.textContent = `${agente.id_agente} - ${agente.nombre}`;

            // 4. Si es el agente que ya tiene asignado, lo marcamos pero lo deshabilitamos
            if (agente.id_agente === idAgenteActual) {
                option.disabled = true;
                option.textContent += " (Agente Actual)";
            }

            selectAgente.appendChild(option);
            });

            console.log(`Selector de nuevos agentes poblado con ${agentes.length} registros.`);

        } catch (error) {
            console.error("Error al poblar el selector de agentes:", error);
        }
        }

        /**
         * Limpia los campos del formulario y oculta o vacía la última búsqueda efectuada.
         */
        export function limpiarFormularioCambioAgente() {
        // Limpiar inputs
        document.getElementById('client-AgtChg-id').value = "";
        document.getElementById('client-AgtChg-name').value = "";
        document.getElementById('client-AgtChg-agent').value = "";
        document.getElementById('client-AgtChg-Newagent').value = "";
        document.getElementById('client-AgtChg-search').value = "";

        // Vaciar la tabla de resultados de búsqueda para reiniciar el flujo
        const contenedorResultados = document.getElementById('client-AgtChg-search-results');
        if (contenedorResultados) {
            contenedorResultados.innerHTML = "";
        }

        // Si manejas visibilidad por bloques de estilos, puedes volver a ocultarlo:
        const formulario = document.getElementById('client-AgtChg-form');
        // if (formulario) formulario.style.display = 'none'; 
        }

