
import * as Ut from './1_Utilities.mjs';
import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from "./5_Clients.mjs";
import * as Agt from "./7_Agents.mjs";
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";



        // --- NEW: Render Insurers Table ---

        export async function renderInsurersTab() {
            console.log("Renderizando pestaña segmentada de Aseguradoras...");
            
            // 1. Obtener la referencia inicial segura para ubicar el contenedor padre
            const tbodyOriginal = document.getElementById('insurers-table-body');
            if (!tbodyOriginal) {
                console.error("El elemento con ID 'insurers-table-body' no fue encontrado.");
                return;
            }

            // Buscamos el contenedor padre (donde vive la tabla) para inyectar la barra de búsqueda arriba
            const tableContainer = tbodyOriginal.closest('.table-responsive') || tbodyOriginal.parentElement;
            if (!tableContainer) return;

            // 2. Mostrar indicador de carga inmediato mientras leemos el servicio de datos
            tableContainer.innerHTML = `
                <div class="loading-indicator">
                    <i class="fas fa-spinner fa-spin"></i> Cargando aseguradoras...
                </div>
            `;

            try {
                // 3. Trabajo pesado: Descarga única de datos
                const aseguradoras = await DataService.getAseguradoras();
                const insurersList = Object.values(aseguradoras);

                if (insurersList.length === 0) {
                    tableContainer.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No hay aseguradoras registradas.</p>';
                    return;
                }

                // Ordenamos alfabéticamente por nombre de la aseguradora de manera inicial fija
                const sortedInsurers = insurersList.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

                // 4. Creamos la estructura fija: Barra de búsqueda superior y contenedor dinámico para la tabla
                tableContainer.innerHTML = `
                    <div class="buscador-insurers-container" style="margin-bottom: 15px; display: flex; gap: 10px;">
                        <input type="text" id="input-buscar-insurer-general" class="form-control" placeholder="🔍 Buscar por ID, Nombre, RIF, Teléfono o Correo..." style="padding: 8px 12px; width: 100%; max-width: 400px; border-radius: 6px; border: 1px solid #ccc;">
                    </div>
                    <div id="dinamico-tabla-insurers-general"></div>
                `;

                const contenedorTablaDinamica = document.getElementById('dinamico-tabla-insurers-general');
                const inputBuscar = document.getElementById('input-buscar-insurer-general');

                // 5. Función de filtrado local reactivo en memoria
                const filtrarYRenderizarInsurers = () => {
                    const termino = inputBuscar.value.toLowerCase().trim();

                    // Filtramos sobre el array pre-ordenado alfabéticamente
                    const insurersFiltrados = sortedInsurers.filter(insurer => {
                        const id = (insurer.id_aseguradora || '').toLowerCase();
                        const nombre = (insurer.nombre || '').toLowerCase();
                        const telefono = (insurer.telefono || '').toLowerCase();
                        const email = (insurer.email || '').toLowerCase();
                        const direccion = (insurer.direccion || '').toLowerCase();

                        return id.includes(termino) || 
                            nombre.includes(termino) || 
                            telefono.includes(termino) || 
                            email.includes(termino) ||
                            direccion.includes(termino);
                    });

                    if (insurersFiltrados.length === 0) {
                        contenedorTablaDinamica.innerHTML = '<p class="text-muted text-center" style="padding: 20px;">No se encontraron aseguradoras que coincidan.</p>';
                        return;
                    }

                    // ⚡️ Invocamos tu motor genérico centralizado de utilidades
                    Ut.renderizarListaSegmentada({
                        contenedor: contenedorTablaDinamica,
                        datos: insurersFiltrados,
                        cabeceras: ['ID Aseguradora', 'Nombre', 'Teléfono', 'Email', 'Dirección', 'Acciones'],
                        tamanoBloque: 10, // Bloque ideal de 10 registros por tanda
                        
                        // Retornamos las celdas mapeadas respetando tus variables exactas
                        renderFila: (insurer) => `
                            <td>${insurer.id_aseguradora}</td>
                            <td>${insurer.nombre}</td>
                            <td>${insurer.telefono || 'N/A'}</td>
                            <td>${insurer.email || 'N/A'}</td>
                            <td>${insurer.direccion || ''}</td>
                            <td>
                                <button class="btn small-btn edit-insurer-btn" data-id="${insurer.id_aseguradora}">
                                    Editar
                                </button>
                                <button class="btn small-btn delete-insurer-btn btn-danger" data-id="${insurer.id_aseguradora}">
                                    Eliminar
                                </button>
                            </td>
                        `,
                        
                        // Reactivación quirúrgica y aislada de los listeners nativos por fila
                        alAsignarListeners: (filasNuevas) => {
                            filasNuevas.forEach(fila => {
                                
                                // Botón Editar Aseguradora
                                fila.querySelector('.edit-insurer-btn').addEventListener('click', (e) => {
                                    const idInsurer = e.currentTarget.getAttribute('data-id');
                                    // Acoplamos de forma segura con la función handler de tu ecosistema actual
                                    if (typeof handleEditInsurer === 'function') {
                                        handleEditInsurer(idInsurer);
                                    } else if (typeof editInsurer === 'function') {
                                        editInsurer(idInsurer);
                                    } else {
                                        console.log("Disparando edición para aseguradora:", idInsurer);
                                    }
                                });

                                // Botón Eliminar Aseguradora
                                fila.querySelector('.delete-insurer-btn').addEventListener('click', (e) => {
                                    const idInsurer = e.currentTarget.getAttribute('data-id');
                                    if (typeof handleDeleteInsurer === 'function') {
                                        handleDeleteInsurer(idInsurer);
                                    } else if (typeof deleteInsurer === 'function') {
                                        deleteInsurer(idInsurer);
                                    } else {
                                        console.log("Disparando eliminación para aseguradora:", idInsurer);
                                    }
                                });

                            });
                        }
                    });
                };

                // 6. Conectamos el input para responder instantáneamente al escribir
                inputBuscar.addEventListener('input', filtrarYRenderizarInsurers);

                // Primera ejecución automática al abrir la sección
                filtrarYRenderizarInsurers();

            } catch (error) {
                Ut.showMessage('error', 'Error al cargar las aseguradoras: ' + error.message);
                console.error('Error en renderInsurersTab:', error);
            }
        }

        // COMIENZO DEL AJUSTE 9 (Función handleAddInsurer)
        export async function handleAddInsurer(event) { // <<-- 1. Hacemos la función ASYNC
            event.preventDefault();

            // 1. Captura los valores del formulario (se mantiene)
            const insurerId = document.getElementById('insurer-id').value.trim();
            const insurerName = document.getElementById('insurer-name').value.trim();
            const insurerContact = document.getElementById('insurer-contact').value.trim();
            const insurerPhone = document.getElementById('insurer-phone').value.trim();
            const insurerEmail = document.getElementById('insurer-email').value.trim();

            // 2. Realiza la validación (se mantiene)
            if (!insurerId) {
                Ut.showMessage('error', 'El ID de la aseguradora es obligatorio.');
                return;
            }

            try {
                // 3. LECTURA (R): Validación de ID duplicado usando DataService
                // REEMPLAZAR: if (data.aseguradoras[insurerId]) {
                const aseguradorasExistentes = await DataService.getAseguradoras();
                if (aseguradorasExistentes[insurerId]) {
                    Ut.showMessage('error', `Ya existe una aseguradora con el ID ${insurerId}.`);
                    return;
                }
            } catch (error) {
                Ut.showMessage('error', 'Error al verificar la existencia de la aseguradora: ' + error.message);
                return;
            }

            // 4. Crea el objeto de la nueva aseguradora (se mantiene)
            const newInsurer = {
                id_aseguradora: insurerId,
                nombre: insurerName,
                contacto: insurerContact,
                telefono: insurerPhone,
                email: insurerEmail,
                direccion: '' // Asumo que se inicializa vacío
            };

            try {
                // 5. CREACIÓN (C): Guardar el nuevo objeto usando DataService
                // REEMPLAZAR: data.aseguradoras[insurerId] = newInsurer;
                // REEMPLAZAR: saveDataToLoc();
                //await DataService.saveAseguradora(newInsurer); 
                await Ut.executeDataOperation(async () => {
                    // Simulación de la latencia de la API (opcional)
                    await new Promise(resolve => setTimeout(resolve, 50)); 
                    
                    // ⭐️ ÚNICA línea de manipulación de la DB ⭐️
                    localDatabase.aseguradoras[insurerId] = newInsurer; 
                    return newInsurer; 
                });


                // 6. Resetea el formulario y actualiza la tabla
                document.getElementById('add-insurer-form').reset();
                await renderInsurersTab(); // Aseguramos que el renderizado espere

                Ut.showMessage('success', `Aseguradora '${insurerName}' (${insurerId}) añadida correctamente.`);
                
            } catch (error) {
                Ut.showMessage('error', 'Error al añadir la aseguradora: ' + error.message);
            }
        }
        
        // En scripts.js, busca la función function handleEditInsurer(event)

        export async function handleEditInsurer(event) {
            // Obtenemos el ID del dataset del botón
            const insurerId = event.currentTarget.dataset.id;
            
            try {
                const allInsurers = await DataService.getAseguradoras();
                const insurer = allInsurers[insurerId];
                
                if (insurer) {
                    // 1. CAMBIO DE VISTA (Simplificado)
                    // Ocultamos el contenedor de la tabla y mostramos el del formulario
                    document.getElementById('insurers-view-content').style.display = 'none';
                    document.getElementById('edit-insurer-form').style.display = 'block';

                    // 2. RELLENO DE DATOS
                    document.getElementById('edit-insurer-id').value = insurer.id_aseguradora;
                    document.getElementById('edit-insurer-name').value = insurer.nombre || '';
                    document.getElementById('edit-insurer-contact').value = insurer.contacto || '';
                    document.getElementById('edit-insurer-phone').value = insurer.telefono || '';
                    document.getElementById('edit-insurer-email').value = insurer.email || '';
                    document.getElementById('edit-insurer-address').value = insurer.direccion || '';

                    // 3. MANEJO DEL SUBMIT
                    const editForm = document.getElementById('edit-insurer-form-element');
                    editForm.onsubmit = async function(e) {
                        e.preventDefault();
                        await handleSaveInsurerChanges();
                    };

                } else {
                    Ut.showMessage('error', `Aseguradora con ID ${insurerId} no encontrada.`);
                }
            } catch (error) {
                Ut.showMessage('error', 'Error al cargar datos para edición.');
                console.error('Error en handleEditInsurer:', error);
            }
        }

        // En scripts.js, busca la función function handleSaveInsurerChanges()
        // COMIENZO DEL AJUSTE 11 (Función handleSaveInsurerChanges)

        export async function handleSaveInsurerChanges() {
            const insurerId = document.getElementById('edit-insurer-id').value;
            
            try {
                const allInsurers = await DataService.getAseguradoras();
                const insurer = allInsurers[insurerId];
                
                if (!insurer) {
                    Ut.showMessage('error', `Error al actualizar: Aseguradora con ID ${insurerId} no encontrada.`);
                    return;
                }
                
                const updatedInsurer = {
                    ...insurer,
                    nombre: document.getElementById('edit-insurer-name').value.trim(),
                    contacto: document.getElementById('edit-insurer-contact').value.trim(),
                    telefono: document.getElementById('edit-insurer-phone').value.trim(),
                    email: document.getElementById('edit-insurer-email').value.trim(),
                    direccion: document.getElementById('edit-insurer-address').value.trim()
                };
                
                // 1. Guardar cambios
                await DataService.saveAseguradora(updatedInsurer); 
                
                // 2. --- MANEJO DE VISIBILIDAD CRÍTICO ---
                const formDiv = document.getElementById('edit-insurer-form');
                const tableDiv = document.getElementById('insurers-view-content');

                // Ocultamos el formulario
                if (formDiv) formDiv.style.display = 'none';

                // Mostramos la tabla (Usamos style.display para asegurar que se vea)
                if (tableDiv) {
                    tableDiv.style.display = 'block'; 
                    tableDiv.classList.add('active');
                }
                
                // 3. Volver a renderizar la tabla con los datos nuevos
                await renderInsurersTab();
                
                Ut.showMessage('success', `Aseguradora "${updatedInsurer.nombre}" actualizada correctamente.`);
                
            } catch (error) {
                Ut.showMessage('error', 'Error al guardar los cambios.');
                console.error('Error en handleSaveInsurerChanges:', error);
            }
        }


        // En scripts.js, busca la función function handleDeleteInsurer(event)

        export async function handleDeleteInsurer(event) { // <<-- 1. Hacemos la función ASYNC
            const insurerId = event.currentTarget.dataset.id;
            
            if (confirm(`¿Estás seguro de que quieres eliminar la aseguradora con ID ${insurerId}?`)) {
                
                try {
                    // 2. ELIMINACIÓN (D): Usar el DataService para eliminar
                    // REEMPLAZAR: delete data.aseguradoras[insurerId];
                    // REEMPLAZAR: saveDataToLoc();
                    await DataService.deleteAseguradora(insurerId); 
                    
                    // 3. Volver a renderizar la tabla
                    // REEMPLAZAR: renderInsurersTab();
                    await renderInsurersTab();
                    
                    Ut.showMessage('success', `Aseguradora con ID ${insurerId} eliminada correctamente.`);

                } catch (error) {
                    Ut.showMessage('error', 'Error al eliminar la aseguradora. Revisa la consola.');
                    console.error('Error en handleDeleteInsurer:', error);
                }
            }
        }

