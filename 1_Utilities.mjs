

import { localDatabase } from "./scripts.mjs";
import { DataService } from "./scripts.mjs";


import * as Flt from './2_Filters.mjs';
import * as FltBg from './3_FiltBudg.mjs';
import * as DtMg from './4_DataMg.mjs';
import * as Clt from './5_Clients.mjs';
import * as Crs from './6_Carriers.mjs';
import * as Agt from './7_Agents.mjs';
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import * as Principal from "./scripts.mjs";



let currentSection = 'dashboard-section';

        // =========================================================================
        // Función de mesajeria interna genérica
        // =========================================================================
        export function showMessage(type, text) {
            const messageBox = document.getElementById('message-box');

            // ⭐️ CORRECCIÓN CLAVE: Protección contra NULL ⭐️
            if (!messageBox) {
                console.warn(`No se pudo mostrar el mensaje: Contenedor con ID 'message-box' no encontrado.`);
                return; // Detiene la función de forma segura.
            }

            messageBox.innerHTML = ''; // Ahora esta línea es segura.
            
            const alertDiv = document.createElement('div');
            // Nota: Es mejor usar clases de Bootstrap (alert-success, alert-danger) si las tiene definidas. 
            // Si 'alert success' o 'alert danger' funcionan en su CSS, manténgalo.
            alertDiv.className = `alert ${type}`; 
            alertDiv.textContent = text;
            
            messageBox.appendChild(alertDiv);
            
            setTimeout(() => {
                alertDiv.remove();
            }, 5000);
        }   

        // =========================================================================
        // Función para configurar el listener de envío de emails
        // Se ajustó 'data' a 'localDatabase' y 'nombre_completo' a 'nombre'
        // =========================================================================
        export function setupEmailSender() {
            const sendEmailBtn = document.getElementById('send-email-btn');
            //console.log('setupEmailSender() Btn',sendEmailBtn);
            
            if (!sendEmailBtn) return; 

            sendEmailBtn.addEventListener('click', async () => {
                const selectedCheckboxes = document.querySelectorAll('.receipt-checkbox:checked');
                //console.log('setupEmailSender() CheckBox',selectedCheckboxes);
                if (selectedCheckboxes.length === 0) {
                    showMessage('warning', 'Selecciona al menos un recibo para enviar un correo.');
                    return;
                }

                // 1. Recopilar y agrupar las pólizas seleccionadas por ID de Cliente
                // Esto asegura que un cliente con 3 pólizas seleccionadas solo reciba 1 correo.
                let clientsToSend = new Map();
                let missingEmailsCount = 0;

                selectedCheckboxes.forEach(checkbox => {
                    const recipietId = checkbox.dataset.receiptId;
                    const policy = localDatabase.polizas[localDatabase.recibos[recipietId].id_poliza];
                    //console.log('setupEmailSender() IDpolicy',recipietId);
                    //console.log('setupEmailSender() policy',policy);
                    
                    if (policy) {
                        const client = localDatabase.clientes[policy.id_cliente];
                        
                        if (client && client.email) {
                            if (!clientsToSend.has(policy.id_cliente)) {
                                clientsToSend.set(policy.id_cliente, {
                                    email: client.email,
                                    nombre: client.nombre || 'Cliente',
                                    policies: []
                                });
                            }
                            clientsToSend.get(policy.id_cliente).policies.push(policy);
                        } else {
                            missingEmailsCount++;
                        }
                    }
                });
                
                const totalClients = clientsToSend.size;

                if (totalClients === 0) {
                    showMessage('error', 'Ninguna de las pólizas seleccionadas tiene un correo electrónico de cliente válido.');
                    return;
                }

                showMessage('info', `Abriendo ${totalClients} borrador(es) de correo. Por favor, revisa tus ventanas emergentes (pop-ups).`);

                // 2. Iterar sobre cada cliente único y abrir UNA ventana de correo
                clientsToSend.forEach(clientData => {
                    const { email, nombre, policies } = clientData;

                    // Construir la lista de pólizas en el cuerpo
                    const policyList = policies.map(p => 
                        `- Póliza N° ${p.id_poliza} (${p.ramo}) - Vence el ${p.fecha_vencimiento}`
                    ).join('\n');
                    
                    const subject = encodeURIComponent(`Recordatorio de Pago de Póliza(s) - ${policies.length > 1 ? 'Múltiples Pólizas' : policies[0].id_poliza}`);
                    
                    const bodyContent = encodeURIComponent(
                        `Estimado/a ${nombre},\n\n` +
                        `Le recordamos que tiene los siguientes recibos de póliza pendientes de pago. Por favor, revise los detalles a continuación:\n\n` +
                        `=======================================================\n` +
                        `${policyList}\n` +
                        `=======================================================\n\n` +
                        `Agradecemos su pronta gestión. Si ya realizó el pago, por favor ignore este mensaje.\n\n` +
                        `Saludos cordiales,\n` +
                        `Tu Agente de Seguros`
                    );

                    // Abrir el cliente de correo predeterminado del usuario (puede ser bloqueado)
                    window.open(`mailto:${email}?subject=${subject}&body=${bodyContent}`, '_blank');
                });

                // 3. Notificación final
                let finalMessage = `Se han abierto ${totalClients} borrador(es) de correo electrónico.`;
                if (missingEmailsCount > 0) {
                    finalMessage += ` (${missingEmailsCount} póliza(s) fueron omitidas por falta de email del cliente.)`;
                }
                showMessage('success', finalMessage);

                // 4. Limpiar la selección
                selectedCheckboxes.forEach(checkbox => { checkbox.checked = false; });
                const selectAllCheckbox = document.getElementById('select-all-receipts');
                if (selectAllCheckbox) { selectAllCheckbox.checked = false; }
            });
        }

        // Incluye la función genérica de envío de correos en tu código
        export function sendEmails(items, subject, bodyTemplate) {
            if (items.length === 0) {
                showMessage('warning', 'Por favor, seleccione al menos un registro para enviar un correo.');
                return;
            }

            const mailtoLinks = items.map(item => {
                const clientEmail = (data.clientes[item.id_cliente] || {}).email || '';
                const body = encodeURIComponent(bodyTemplate(item));
                const encodedSubject = encodeURIComponent(subject);
                return `mailto:${clientEmail}?subject=${encodedSubject}&body=${body}`;
            });

            // Abre un mailto por cada elemento seleccionado
            mailtoLinks.forEach(link => window.open(link, '_blank'));

            showMessage('success', `Se han preparado correos electrónicos para ${items.length} registro(s) seleccionado(s).`);
        };


        /**
         * Genera un ID único basado en el tiempo y un número aleatorio.
         * Esta función es esencial para DataService.savePolicy.
         * @param {string} prefix - Prefijo para el ID.
         * @returns {string} ID único.
         */
        export function generateUniqueId(prefix = 'ID') {
            return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
        }
        // =========================================================================

        // =========================================================================
        // Funciones Reportes PDF
        // ========================================================================= 

        export function generateDashboardPdf() {
            // La función verifica si html2canvas está disponible
            console.log("generateDashboardPdf()")
            if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined' || !window.jspdf.jsPDF) {
                showMessage('error', 'Librerías de generación de PDF no disponibles. Por favor, recargue la página.');
                return;
            }

            showMessage('info', 'Generando Reporte PDF. Esto puede tomar unos segundos...')
            const dashboardElement = document.getElementById('dashboard-section');

            html2canvas(dashboardElement, { scale: 2 }).then(canvas => {
                const imgData = canvas.toDataURL('image/jpeg', 1.0); // Calidad 100%
                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF('p', 'mm', 'a4');
                
                // Dimensiones de la página A4 en mm (210 x 297)
                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = pdf.internal.pageSize.getHeight();
                
                // Dimensiones de la imagen del canvas
                const imgCanvasWidth = canvas.width;
                const imgCanvasHeight = canvas.height;
                
                // Calcular la relación de aspecto de la imagen del canvas
                const imgRatio = imgCanvasWidth / imgCanvasHeight;
                
                let imgWidth = pdfWidth - 20; // Dejar un margen de 10mm a cada lado
                let imgHeight = imgWidth / imgRatio;

                // Si la altura calculada es mayor que la altura de la página,
                // ajustamos la altura y el ancho para que quepa verticalmente
                if (imgHeight > pdfHeight - 20) {
                    imgHeight = pdfHeight - 20; // Dejar un margen de 10mm arriba y abajo
                    imgWidth = imgHeight * imgRatio;
                }

                // Centrar la imagen en la página
                const xPosition = (pdfWidth - imgWidth) / 2;
                const yPosition = (pdfHeight - imgHeight) / 2;

                pdf.addImage(imgData, 'JPEG', xPosition, yPosition, imgWidth, imgHeight);

                pdf.save('reporte_dashboard.pdf');
                showMessage('success', 'Reporte del dashboard generado exitosamente.');
            });
        }


        // =========================================================================
        // Utilititario de Operaciones con data
        // ========================================================================= 

        /**
         * Función de alto nivel que centraliza la lógica de persistencia (guardado).
         * Llama a una función de servicio y, si tiene éxito, llama a saveDataToLocalStorage().
         * @param {Function} serviceCall - La función específica del servicio (ej: DataService.savePolicy).
         * @param {...any} args - Los argumentos para la llamada de servicio.
         * @returns {Promise<any>} El resultado de la llamada de servicio.
         */
        export async function executeDataOperation(serviceCall, ...args) {
            try {
                // 1. Ejecutar la operación (que SÓLO modifica la localDatabase)
                const result = await serviceCall(...args);
                
                // 2. Persistir el estado (solo en este entorno de prueba)
                DtMg.saveDataToLocalStorage(); 
                
                return result;
            } catch (error) {
                console.error('Error durante la operación de datos:', error);
                showMessage('danger', `Error en la operación: ${error.message || 'Error desconocido'}`);
                throw error;
            }
        }

        // En scripts.js, reemplaza tu función updateSelectOptions existente:
        export async function updateSelectOptions() {
            // 1. Obtener datos frescos
            const [clientes, aseguradoras, agentes, ramos] = await Promise.all([
                DataService.getClientes(),
                DataService.getAseguradoras(),
                DataService.getAgentes(),
                DataService.getRamos()
            ]);

            // 2. Definir Selectores
            const selects = {
                client: document.getElementById('policy-client'),
                insurer: document.getElementById('policy-insurer'),
                agent: document.getElementById('policy-agent'),
                ramo: document.getElementById('policy-ramo'),
                // Selectores de edición (si existen)
                editAgent: document.getElementById('edit-policy-agent')
            };

            // 3. Lógica de Agentes (Solución al "0-")

                // --- LÓGICA PARA AGENTES (Filtro y Formulario) ---
                const agentSelects = [
                    document.getElementById('policy-agent'),
                    document.getElementById('edit-policy-agent'),
                    document.getElementById('filter-agent-commission')
                ];

                agentSelects.forEach(select => {
                    if (!select) return;
                    
                    // Limpiar y poner opción por defecto
                    select.innerHTML = select.id.includes('filter') 
                        ? '<option value="">-- Todos los Agentes --</option>'
                        : '<option value="">-- Seleccionar Agente --</option>';

                    // Convertir objeto a Array de valores si es necesario
                    const listaAgentes = Object.values(agentes || {});

                    if (listaAgentes.length > 0) {
                        listaAgentes.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')).forEach(agente => {
                            const option = document.createElement('option');
                            // IMPORTANTE: El value DEBE ser el ID real del agente
                            option.value = agente.id_agente || agente.id; 
                            option.textContent = `${agente.id_agente || ''} - ${agente.nombre}`;
                            select.appendChild(option);
                        });
                        //console.log(`✅ Agentes cargados en ${select.id}`);
                    }
                });




            
            // 4. Lógica de Clientes y Aseguradoras
            if (selects.client) {
                selects.client.innerHTML = '<option value="">-- Seleccionar Cliente --</option>';
                Object.keys(clientes).forEach(id => {
                    const opt = new Option(`${id} - ${clientes[id].nombre}`, id);
                    selects.client.add(opt);
                });
            }

            if (selects.insurer) {
                selects.insurer.innerHTML = '<option value="">-- Seleccionar Aseguradora --</option>';
                Object.keys(aseguradoras).forEach(id => {
                    const opt = new Option(`${id} - ${aseguradoras[id].nombre}`, id);
                    selects.insurer.add(opt);
                });
            }
            
            // 5. Lógica de Ramos (Nuevo)
            if (selects.ramo) {
                selects.ramo.innerHTML = '<option value="">-- Seleccionar Ramo --</option>';
                Object.values(ramos).forEach(r => {
                    selects.ramo.add(new Option(r.nombre, r.id));
                });
            }
        }


        // =========================================================================
        // Varios Navegacion
        // ========================================================================= 


        export async function switchSection(sectionId) {
            // 1. Lógica para ocultar todas las secciones
            // Ocultamos las que usan la clase .section
            const sections = document.querySelectorAll('.section');
            sections.forEach(sec => sec.classList.remove('active'));
            
            // Ocultamos los contenedores de presupuesto (NUEVO: Incluimos el maestro)
            const masterBudget = document.getElementById('general-annual-budget-creating');
            const manualBudget = document.getElementById('annual-manual-budget-creating');
            
            if (masterBudget) masterBudget.style.display = 'none';
            if (manualBudget) manualBudget.style.display = 'none';

            // 2. Lógica para mostrar la sección seleccionada
            const activeSection = document.getElementById(sectionId);
            
            if (activeSection) {
                // ✅ CAMBIO CLAVE: Si es cualquiera de las vistas de presupuesto, usamos display block
                if (sectionId === 'general-annual-budget-creating' || sectionId === 'annual-manual-budget-creating') {
                    activeSection.style.display = 'block';
                    console.log(`✅ switchSection: Mostrando vista de presupuesto (${sectionId})`);
                } else {
                    // Para las secciones antiguas, usamos la clase 'active'
                    activeSection.classList.add('active');
                }
            }

            // 3. Lógica para el sidebar (Se mantiene tu mapeo)
            const navButtons = document.querySelectorAll('.sidebar button');
            navButtons.forEach(btn => btn.classList.remove('active'));

            const navButtonMap = {
                'dashboard-section': 'nav-dashboard',
                'budget-dashboard-section':'nav-budget',
                'clients-section': 'nav-clients',
                'insurers-section': 'nav-insurers',
                'policies-management-section':'nav-policies',
                'policies-section': 'nav-policies',
                'alertas-section-combined': 'nav-vencimiento',
                'general-annual-budget-creating': 'nav-createbudget', // Match con el sidebar
                'agent-magement-section':'nav-agent-management',
                'agents-section':'nav-agents',
                'agent-paidment-commissions-section':'nav-agentPaidcommissions',
                'agent-paidstatement-section':'nav-agent-paid-statement',
                'reciepts-management-section':'nav-reciepts-section',
                'recursos-varios-section':'nav-resources',
            };

            const navIdToActivate = navButtonMap[sectionId];
            if (navIdToActivate) {
                const btn = document.getElementById(navIdToActivate);
                if (btn) btn.classList.add('active');
            }

            currentSection = sectionId;

            // 4. Renderizado o Inicialización (Tus condicionales de alertas y dashboard)
            if (sectionId === 'alerts-section') {
                if (typeof Rcp.renderPendingReceipts === 'function') Rcp.renderPendingReceipts();
            } else if (sectionId === 'alertas-section-combined') {
                if (typeof Plc.renderUpcomingRenewals === 'function') {
                    await Plc.populatePolicyAlertFilters();
                    await Plc.renderUpcomingRenewals();
                }
            } 
            
            if (sectionId === 'dashboard-section') {
                if (typeof Flt.renderDashboard === 'function') await Flt.renderDashboard();
            }

            // Siempre refrescar el dashboard de presupuesto al final si existe la función
            if (typeof FltBg.refreshBudgetDashboard === 'function') {
                FltBg.refreshBudgetDashboard();
            }
        }

        export function switchTab(containerId, tabId) {
            // 1. Limpieza normal
            document.querySelectorAll('.tab-buttons button').forEach(btn => btn.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

            // 2. Validación de seguridad (Protección contra NULL)
            const tabElement = document.getElementById(tabId);
            const containerElement = document.getElementById(containerId);

            if (tabElement) {
                tabElement.classList.add('active');
            } else {
                console.warn(`Aviso: El botón con ID '${tabId}' no existe en el HTML.`);
            }

            if (containerElement) {
                containerElement.classList.add('active');
            } else {
                console.error(`Error Crítico: El contenedor con ID '${containerId}' no existe.`);
            }
        }

        // =========================================================================
        // Varios Utilitarios
        // ========================================================================= 

        export function formatCurrency(value) {
            if (typeof value !== 'number') {
                // Aseguramos que el valor sea un número si es una cadena que representa uno
                value = parseFloat(value) || 0; 
            }
            // Si sigue sin ser número o es nulo/cero, devuelve el valor formateado
            if (typeof value !== 'number') return '$0.00'; 
            
            return new Intl.NumberFormat('es-MX', { 
                style: 'currency', 
                currency: 'MXN' // Usando Peso Mexicano (MXN)
            }).format(value);
        }

        export function getRandomInt(min, max) {
            return Math.floor(Math.random() * (max - min + 1)) + min;
        }

        export function renderTable(containerId, dataObject, columnMap) {
            const container = document.getElementById(containerId);
            if (!container) {
                console.error(`Contenedor con ID '${containerId}' no encontrado.`);
                return;
            }

            const table = container.querySelector('table');
            if (!table) {
                console.error(`Tabla no encontrada dentro del contenedor '${containerId}'.`);
                return;
            }

            const thead = table.querySelector('thead');
            const tbody = table.querySelector('tbody');

            // Generar los encabezados de la tabla
            thead.innerHTML = '';
            let headerRow = '<tr>';
            columnMap.forEach(col => {
                headerRow += `<th>${col.label}</th>`;
            });
            headerRow += '<th class="actions-cell">Acciones</th>';
            headerRow += '</tr>';
            thead.innerHTML = headerRow;

            // Generar las filas de datos
            tbody.innerHTML = '';
            for (const key in dataObject) {
                const item = dataObject[key];
                const row = document.createElement('tr');
                
                let rowContent = '';
                columnMap.forEach(col => {
                    rowContent += `<td>${item[col.key] || ''}</td>`;
                });
              
                // En scripts.js, dentro de function renderTable(containerId, dataObject, columnMap)
                // Busca: // Añadir los botones de acciones
                // Y reemplaza las líneas del <td>:

                // Añadir los botones de acciones
                rowContent += `
                <td class="actions-cell">
                    <button class="icon-btn edit-btn" 
                        onclick="handleEditClient(event)" 
                        data-id="${item.id_cliente}">
                        <i class="fas fa-edit"></i>
                    </button>
 
                    <button class="icon-btn delete-btn" 
                        onclick="handleDeleteClient(event)" 
                        data-id="${item.id_cliente}">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
                `;

                row.innerHTML = rowContent;
                tbody.appendChild(row);
            }
        }


        export function readFileAsText(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = (e) => reject(new Error('Error al leer el archivo.'));
                reader.readAsText(file);
            });
        }

        /**
         * Genera el HTML de una tabla a partir de un array de datos y un mapa de columnas, 
         * con soporte opcional para una columna de acciones.
         * @param {Array<Object>} dataArray - Array de objetos a listar.
         * @param {Array<Object>} columnMap - Mapeo de columnas.
         * @param {function(item: Object): string} [actionGenerator] - Función para generar el HTML de la columna 'Acciones'.
         * @returns {string} HTML de la tabla.
         */
        export function renderDataArrayTable(dataArray, columnMap, actionGenerator = null) {
            if (!dataArray || dataArray.length === 0) {
                return '<p>No hay datos para mostrar.</p>';
            }

            let headerRow = '<thead><tr>';
            columnMap.forEach(col => {
                const alignmentClass = col.align === 'right' ? 'text-right' : '';
                headerRow += `<th class="${alignmentClass}">${col.label}</th>`;
            });
            
            if (actionGenerator) {
                headerRow += '<th class="actions-cell">Acciones</th>';
            }
            headerRow += '</tr></thead>';

            let tableRows = dataArray.map(item => {
                let rowContent = '<tr>';
                columnMap.forEach(col => {
                    let value = item[col.key] || '';
                    
                    // Asumimos que formatCurrency está definido globalmente
                    if (col.format === 'currency' && typeof formatCurrency === 'function') {
                        value = formatCurrency(value);
                    }
                    
                    const alignmentClass = col.align === 'right' ? 'text-right' : '';
                    rowContent += `<td class="${alignmentClass}">${value}</td>`;
                });
                
                if (actionGenerator) {
                    rowContent += `<td class="actions-cell">${actionGenerator(item)}</td>`;
                }
                
                rowContent += '</tr>';
                return rowContent;
            }).join('');

            return `
                <div class="table-responsive">
                    <table class="data-table">
                        ${headerRow}
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                </div>
            `;
        }


        //---------------Fucion 50,30,20 para estatus recibo para data de pruebas ----------------//
        export function seleccionarValorStatusRecibo() {
        // 1. Generar un número aleatorio entre 0 (inclusivo) y 100 (exclusivo)
        const numeroAleatorio = Math.random() * 100;

        // Opcional: Para seguimiento, puedes descomentar la siguiente línea
        // console.log(`Número aleatorio generado: ${numeroAleatorio.toFixed(2)}`);

        // 2. Comprobar en qué rango de porcentaje cae el número aleatorio
        
        // Primer valor (50% de las veces): Rango 0 < n <= 50
        if (numeroAleatorio < 50) {
            return "Pagado";
        } 
        
        // Segundo valor (30% de las veces): Rango 50 < n <= 80 (50 + 30)
        else if (numeroAleatorio < 80) { // 80 es el límite acumulado de 50 + 30
            return "Pendiente";
        } 
        
        // Tercer valor (20% de las veces): Rango 80 < n <= 100 (80 + 20)
        else { // Si el número es 80 o más, cae en el último 20%
            return "Anulado";
        }
        }

        /* Calcula los días restantes para el vencimiento o los días de vencida.
         * @param {string} endDate La fecha de vencimiento en formato 'YYYY-MM-DD'.
         * @returns {number} Número de días hasta el vencimiento (positivo) o días vencidos (negativo).
         */
        export function getDaysUntilExpiration(endDate) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const expirationDate = new Date(endDate);
            expirationDate.setHours(0, 0, 0, 0);

            const timeDifference = expirationDate.getTime() - today.getTime();
            const dayDifference = Math.ceil(timeDifference / (1000 * 60 * 60 * 24));
            
            return dayDifference;
        }

        // -----------------------------------------------------------------------------
        // Función de Utilidad: Llenar Selectores (Resuelve el ReferenceError)
        // -----------------------------------------------------------------------------
        export function populateSelect(selectElementId, dataMap, valueKey, textKey) {
            const select = document.getElementById(selectElementId);
            
            if (!select) {
                console.warn(`Elemento SELECT con ID ${selectElementId} no encontrado.`);
                return;
            }

            // Limpiar opciones existentes
            select.innerHTML = ''; 

            // Añadir opción por defecto
            const defaultOption = document.createElement('option');
            defaultOption.value = '';
            defaultOption.textContent = `--- Seleccionar ---`; 
            defaultOption.disabled = true;
            defaultOption.selected = true;
            select.appendChild(defaultOption);

            // Determinar si los datos son un Array o un Mapa/Objeto (como DataService.clientes)
            const dataArray = Array.isArray(dataMap) ? dataMap : Object.values(dataMap);

            dataArray.forEach(item => {
                if (item && item[valueKey] && item[textKey]) {
                    const option = document.createElement('option');
                    // Usar el valor para la clave (e.g., el ID)
                    option.value = item[valueKey]; 
                    // Usar el texto para la etiqueta visible (e.g., el nombre)
                    option.textContent = item[textKey]; 
                    select.appendChild(option);
                }
            });
        }
        
        /**
         * Genera un informe PDF con la lista de pólizas con recibos pendientes (al día de hoy y futuras).
         * Utiliza jspdf y jspdf-autotable.
         */
        export async function generatePdfReport() {
            try {
                showMessage('info', 'Generando Reporte PDF. Esto puede tomar unos segundos...');
                
                // 1. Obtener los datos de los recibos pendientes
                // Reutilizamos la lógica de filtrado de renderPendingReceipts: 
                // Pólizas cuyo estatus NO es 'Pagado' o 'Anulado'.
                const allPolizas = Object.values(window.data.polizas);
                const pendingReceipts = allPolizas.filter(poliza => 
                    poliza.recibo_estatus !== 'Pagado' && poliza.recibo_estatus !== 'Anulado'
                );

                if (pendingReceipts.length === 0) {
                    showMessage('warning', 'No hay recibos pendientes para generar el reporte.');
                    return;
                }

                // 2. Preparar la estructura del PDF (Usando jspdf)
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF();
                const reportDate = new Date().toLocaleDateString();

                // Título del Reporte
                doc.setFontSize(18);
                doc.text("Reporte de Alertas de Recibos Pendientes", 14, 20);

                // Subtítulo y Fecha
                doc.setFontSize(10);
                doc.text(`Fecha de Generación: ${reportDate}`, 14, 27);
                doc.text(`Total de Recibos Pendientes: ${pendingReceipts.length}`, 14, 32);

                // 3. Preparar los datos para jspdf-autotable
                const headers = [
                    'ID Póliza', 
                    'Agente',
                    'Cliente', 
                    'Aseguradora', 
                    'Ramo', 
                    'Vencimiento', 
                    'Prima ($)', 
                    'Estatus Actual'
                ];
                
                // Mapear los datos al formato de tabla
                const data = await Promise.all(pendingReceipts.map(async poliza => {
                    const cliente = await DataService.getClienteById(poliza.id_cliente);
                    const aseguradora = await DataService.getAseguradoraById(poliza.id_aseguradora);
                    const prima = poliza.prima || poliza.recibo_monto || 0;

                    return [
                        poliza.id_poliza,
                        window.data.agentes[poliza.id_agente]?.nombre || poliza.id_agente,
                        cliente ? cliente.nombre : 'N/A',
                        aseguradora ? aseguradora.nombre : 'N/A',
                        poliza.ramo,
                        poliza.fecha_vencimiento,
                        prima.toFixed(2),
                        poliza.recibo_estatus
                    ];
                }));

                // 4. Generar la tabla usando jspdf.plugin.autotable
                doc.autoTable({
                    startY: 40,
                    head: [headers],
                    body: data,
                    theme: 'grid',
                    styles: {
                        fontSize: 8,
                        cellPadding: 3,
                    },
                    headStyles: {
                        fillColor: [0, 77, 153], // var(--primary-color) #004d99
                        textColor: 255,
                        fontStyle: 'bold'
                    },
                    columnStyles: {
                        5: { halign: 'right' } // Alinear Prima a la derecha
                    },
                });

                // 5. Guardar el PDF
                doc.save(`Reporte_Recibos_Pendientes_${new Date().toISOString().slice(0, 10)}.pdf`);
                
                showMessage('success', 'Reporte PDF generado y descargado con éxito.');

            } catch (error) {
                console.error("Error al generar el reporte PDF:", error);
                showMessage('danger', `Error al generar el reporte: ${error.message || 'Error desconocido'}`);
            }
        }

                // =========================================================================
        //Genera por separado el identificados de segmrnto de presupuesto
        // =========================================================================

        export async function parseBudgetId(id) {
            const parts = id.split('-');
            return {
                year: parts[0],
                group: parts[1],
                ramo: parts[2],
                policyType: parts[3],
                insurer: parts[4],
                agent: parts[5]
            };
        }


        // =========================================================================
        //              Paleta de Colores para el Dashboard (Ejemplo)
        // =========================================================================

        /**
         * Genera una paleta de colores dinámica
         * @param {number} count - Cantidad de colores necesarios
         */
        export async function generateDynamicPalette(count) {
            const colors = [];
            for (let i = 0; i < count; i++) {
                // Distribuimos los tonos (H) uniformemente en el círculo cromático (0-360)
                const hue = (i * (360 / count)) % 360;
                // Mantenemos saturación (70%) y brillo (60%) constantes para coherencia visual
                colors.push(`hsl(${hue}, 70%, 60%)`);
            }
            return colors;
        }

        // =========================================================================
        //              Funcion Genérica para Renderizar Listas Grandes (Carga Incremental)
        // =========================================================================

        /**
         * Motor genérico para renderizar cualquier lista de datos de forma incremental (Carga más...)
         * @param {Object} configuracion - Configuración del renderizado
         * @param {HTMLElement} configuracion.contenedor - Dónde se va a inyectar la tabla
         * @param {Array} configuracion.datos - El array completo con los registros encontrados
         * @param {Array} configuracion.cabeceras - Las columnas de la tabla ['ID', 'Nombre', 'Acciones']
         * @param {Function} configuracion.renderFila - Función que recibe un registro y devuelve el HTML de la fila <tr>
         * @param {Function} configuracion.alAsignarListeners - Código para activar eventos (modificar, eliminar) en las filas nuevas
         * @param {number} [configuracion.tamanoBloque=10] - Cuántos registros cargar por tanda
         */
        export function renderizarListaSegmentada({
            contenedor,
            datos,
            cabeceras,
            renderFila,
            alAsignarListeners,
            tamanoBloque = 10
        }) {
            if (!contenedor || !datos) return;

            let indiceActual = 0;

            // 1. Armamos el cascarón de la tabla una sola vez
            const ths = cabeceras.map(c => `<th>${c}</th>`).join('');
            contenedor.innerHTML = `
                <table class="tabla-busqueda">
                    <thead><tr>${ths}</tr></thead>
                    <tbody class="tbody-incremental"></tbody>
                </table>
                <div class="wrapper-cargar-mas text-center mt-3" style="padding: 10px;"></div>
            `;

            const tbody = contenedor.querySelector('.tbody-incremental');
            const wrapperBoton = contenedor.querySelector('.wrapper-cargar-mas');

            // 2. Función interna que inyecta bloques bajo demanda
            const cargarSiguienteBloque = () => {
                const fin = Math.min(indiceActual + tamanoBloque, datos.length);
                const segmento = datos.slice(indiceActual, fin);

                let htmlFilas = '';
                segmento.forEach(registro => {
                    htmlFilas += `<tr class="fila-nueva-tanda">${renderFila(registro)}</tr>`;
                });

                // Inyectamos las filas sin romper lo anterior
                tbody.insertAdjacentHTML('beforeend', htmlFilas);

                // Activamos los listeners solo en las filas que acaban de nacer
                const filasNuevas = tbody.querySelectorAll('.fila-nueva-tanda');
                if (alAsignarListeners) {
                    alAsignarListeners(filasNuevas);
                }

                // Limpiamos la clase temporal
                filasNuevas.forEach(tr => tr.classList.remove('fila-nueva-tanda'));

                indiceActual = fin;

                // 3. Gestionar el botón "Cargar más"
                if (indiceActual < datos.length) {
                    const restantes = datos.length - indiceActual;
                    wrapperBoton.innerHTML = `
                        <p class="small text-muted mb-2">Mostrando ${indiceActual} de ${datos.length} registros.</p>
                        <button type="button" class="btn btn-success btn-sm btn-cargar-mas-accion">
                            Cargar más resultados (${restantes} restantes)
                        </button>
                    `;
                    // El mismo botón sabe qué hacer al clickearse, de forma aislada y cómoda
                    wrapperBoton.querySelector('.btn-cargar-mas-accion').addEventListener('click', cargarSiguienteBloque);
                } else {
                    wrapperBoton.innerHTML = `<p class="small text-muted">Se han cargado todos los ${datos.length} registros.</p>`;
                }
            };

            // Lanzamos la primera tanda automáticamente
            cargarSiguienteBloque();
        }






        