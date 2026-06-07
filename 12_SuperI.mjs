// 12_SuperI.mjs
import * as Ut from './1_Utilities.mjs';
import * as LgDf from './11_LoggingDef.mjs';


import { DataService } from "./scripts.mjs";
import { AuthService } from "./11_LoggingDef.mjs";
import { localDatabase } from "./scripts.mjs"; 


// 1. VARIABLES GLOBALES DEL MÓDULO (Para que todos las vean)
let lastDataGenerated = null;
let lastPeriod = { month: '', year: '' };
const NOMBRE_CORRETAJE = "CORRETAJE DE SEGUROS S.A.";


        /**
         * Gestiona la visibilidad del botón en el sidebar basado en el rol de Administrador.
         */

        export function manageSuperIVisibility() {
            const user = LgDf.AuthService.getCurrentUser();
            const superiBtn = document.getElementById('nav-superi');
            if (superiBtn) {
                superiBtn.style.display = (user && user.role === 'ADMIN') ? 'block' : 'none';
            }
        }

        /**
         * Inicializa los componentes de la sección de la Superintendencia.
         */

        function populateYearFilter() {
            const yearSelect = document.getElementById('superi-filter-year');
            if (!yearSelect) return;

            const currentYear = new Date().getFullYear();
            yearSelect.innerHTML = '';
            
            for (let i = 0; i < 5; i++) {
                const year = currentYear - i;
                const option = document.createElement('option');
                option.value = year;
                option.textContent = year;
                yearSelect.appendChild(option);
            }
        }


        /**
         * Procesa los datos de la base de datos local para generar el reporte agrupado
         */
        export function generateSuperIReport(month, year) {
            const reportData = {}; // Objeto para agrupar: { "Aseguradora": { "Ramo": [recibos] } }

            // 1. Obtener todos los recibos
            const allRecibos = Object.values(localDatabase.recibos || {});

            // 2. Filtrar por Mes, Año y Estatus 'Pagado'
            const filteredRecibos = allRecibos.filter(recibo => {
                if (!recibo.fecha_estatus_recibo || recibo.recibo_estatus !== 'Pagado') return false;
                
                const fechaPago = new Date(recibo.fecha_estatus_recibo);
                const rMonth = (fechaPago.getMonth() + 1).toString().padStart(2, '0');
                const rYear = fechaPago.getFullYear().toString();
                
                return rMonth === month && rYear === year;
            });

            if (filteredRecibos.length === 0) {
                Ut.showMessage('warning', 'No se encontraron recibos pagados para el periodo seleccionado.');
                renderEmptyReport();
                return;
            }

            // 3. Agrupar la data
            filteredRecibos.forEach(recibo => {
                const poliza = localDatabase.polizas[recibo.id_poliza];
                if (!poliza) return;

                const aseguradoraObj = localDatabase.aseguradoras[poliza.id_aseguradora];
                const nombreAseguradora = aseguradoraObj ? aseguradoraObj.nombre : "Aseguradora Desconocida";
                const ramo = poliza.ramo || "Sin Ramo";

                // Inicializar jerarquía si no existe
                if (!reportData[nombreAseguradora]) reportData[nombreAseguradora] = {};
                if (!reportData[nombreAseguradora][ramo]) reportData[nombreAseguradora][ramo] = [];

                // Añadir el detalle del recibo
                reportData[nombreAseguradora][ramo].push({
                    poliza: poliza.id_poliza,
                    recibo: recibo.numero_recibo,
                    fechaPago: recibo.fecha_estatus_recibo,
                    monto: parseFloat(recibo.recibo_monto || 0),
                    comision: parseFloat(recibo.comision_monto || 0)
                });
            });

            // 4. Renderizar en la tabla
            renderSuperITable(reportData);
        }

        /**
         * Genera el HTML de la tabla con subtotales por Ramo y Totales por Aseguradora
         */
        function renderSuperITable(data) {
            const container = document.getElementById('superi-report-container');
            if (!container) return;

            let html = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Póliza</th>
                            <th>Recibo</th>
                            <th>Fecha Pago</th>
                            <th>Monto Recibo</th>
                            <th>Comisión Recibida</th>
                        </tr>
                    </thead>
                    <tbody>`;

            let granTotalMonto = 0;
            let granTotalComision = 0;

            for (const [aseguradora, ramos] of Object.entries(data)) {
                // Fila de Encabezado de Aseguradora
                html += `<tr style="background-color: #f0f0f0; font-weight: bold;"><td colspan="5">${aseguradora}</td></tr>`;
                
                let totalAseguradoraMonto = 0;
                let totalAseguradoraComision = 0;

                for (const [ramo, recibos] of Object.entries(ramos)) {
                    // Fila de Encabezado de Ramo
                    html += `<tr style="background-color: #fafafa; font-style: italic;"><td colspan="5" style="padding-left: 20px;">Ramo: ${ramo}</td></tr>`;
                    
                    let totalRamoMonto = 0;
                    let totalRamoComision = 0;

                    recibos.forEach(r => {
                        html += `
                            <tr>
                                <td style="padding-left: 30px;">${r.poliza}</td>
                                <td>${r.recibo}</td>
                                <td>${r.fechaPago}</td>
                                <td class="text-right">$${r.monto.toLocaleString()}</td>
                                <td class="text-right">$${r.comision.toLocaleString()}</td>
                            </tr>`;
                        totalRamoMonto += r.monto;
                        totalRamoComision += r.comision;
                    });

                    // Subtotal Ramo
                    html += `
                        <tr style="font-weight: 600; color: #555;">
                            <td colspan="3" style="text-align: right;">Subtotal ${ramo}:</td>
                            <td class="text-right">$${totalRamoMonto.toLocaleString()}</td>
                            <td class="text-right">$${totalRamoComision.toLocaleString()}</td>
                        </tr>`;
                    
                    totalAseguradoraMonto += totalRamoMonto;
                    totalAseguradoraComision += totalRamoComision;
                }

                // Total Aseguradora
                html += `
                    <tr style="background-color: #e9ecef; font-weight: bold;">
                        <td colspan="3" style="text-align: right;">TOTAL ${aseguradora}:</td>
                        <td class="text-right">$${totalAseguradoraMonto.toLocaleString()}</td>
                        <td class="text-right">$${totalAseguradoraComision.toLocaleString()}</td>
                    </tr>`;
                
                granTotalMonto += totalAseguradoraMonto;
                granTotalComision += totalAseguradoraComision;
            }

            html += `</tbody></table>`;
            container.innerHTML = html;
        }

        function renderEmptyReport() {
            const container = document.getElementById('superi-report-container');
            if (container) container.innerHTML = '<p style="text-align:center; padding:20px;">No hay datos para mostrar.</p>';
        }

        // 2. FUNCIÓN PRINCIPAL DE DATOS
        export function prepareReportData(month, year) {
            const groupedData = {};
            const recibos = Object.values(localDatabase.recibos || {});
            
            const filtered = recibos.filter(r => {
                if (!r.fecha_estatus_recibo || r.recibo_estatus !== 'Pagado') return false;
                const fecha = new Date(r.fecha_estatus_recibo);
                return (fecha.getUTCMonth() + 1).toString() === month && fecha.getUTCFullYear().toString() === year;
            });

            if (filtered.length === 0) {
                Ut.showMessage('warning', 'No se encontraron recibos pagados en este periodo.');
                document.getElementById('superi-report-results').innerHTML = '<p class="text-muted" style="text-align:center; padding:20px;">Sin datos para el periodo seleccionado.</p>';
                lastDataGenerated = null;
                return;
            }

            filtered.forEach(recibo => {
                const poliza = localDatabase.polizas[recibo.id_poliza] || {};
                const aseguradora = localDatabase.aseguradoras[poliza.id_aseguradora]?.nombre || "Indefinida";
                const ramo = poliza.ramo || "Otros";
                const clienteObj = localDatabase.clientes[poliza.id_cliente];
                const nombreCliente = clienteObj ? clienteObj.nombre : "Cliente no identificado";

                if (!groupedData[aseguradora]) groupedData[aseguradora] = {};
                if (!groupedData[aseguradora][ramo]) groupedData[aseguradora][ramo] = [];

                const montoRecibo = parseFloat(recibo.recibo_monto || 0);
                const porcentaje = parseFloat(recibo.comision_pct || 0);
                const comisionCalculada = parseFloat(((montoRecibo * porcentaje) / 100).toFixed(2));

                groupedData[aseguradora][ramo].push({
                    cliente: nombreCliente,
                    polizaId: recibo.id_poliza,
                    reciboNum: recibo.numero_recibo,
                    fecha: recibo.fecha_estatus_recibo,
                    monto: montoRecibo,
                    comision: comisionCalculada
                });
            });

            // GUARDAMOS LOS DATOS PARA LOS BOTONES
            lastDataGenerated = groupedData;
            lastPeriod = { month, year };

            // DIBUJAMOS LA TABLA
            renderTable(groupedData);
        }

        // 3. FUNCIÓN DE DIBUJO DE TABLA (Ajustada a 2 decimales y 100% ancho)
        export function renderTable(data) {
            const container = document.getElementById('superi-report-results');
            let tableHtml = `
                <table class="data-table" style="width: 100%; margin-top: 20px; border-collapse: collapse; font-size: 0.85rem;">
                    <thead>
                        <tr style="background-color: #004d99; color: white;">
                            <th style="text-align: left; padding: 10px;">Cliente</th>
                            <th style="text-align: left; padding: 10px;">Póliza / Recibo</th>
                            <th style="text-align: center; padding: 10px;">Fecha Pago</th>
                            <th style="text-align: right; padding: 10px;">Monto Recibo</th>
                            <th style="text-align: right; padding: 10px;">Comisión</th>
                        </tr>
                    </thead>
                    <tbody>`;

            let granTotalMonto = 0;
            let granTotalComision = 0;

            for (const [aseguradora, ramos] of Object.entries(data)) {
                tableHtml += `
                    <tr style="background-color: #343a40; color: white; font-weight: bold;">
                        <td colspan="5" style="padding: 10px;">ASEGURADORA: ${aseguradora}</td>
                    </tr>`;

                for (const [ramo, recibos] of Object.entries(ramos)) {
                    let subMonto = 0;
                    let subCom = 0;

                    recibos.forEach(r => {
                        subMonto += r.monto;
                        subCom += r.comision;
                        tableHtml += `
                            <tr style="border-bottom: 1px solid #dee2e6;">
                                <td style="padding: 8px;"><strong>${r.cliente}</strong></td>
                                <td style="padding: 8px;">P: ${r.polizaId}<br><small>R: ${r.reciboNum}</small></td>
                                <td style="padding: 8px; text-align: center;">${r.fecha}</td>
                                <td style="padding: 8px; text-align: right;">$${r.monto.toLocaleString('de-DE', {minimumFractionDigits:2})}</td>
                                <td style="padding: 8px; text-align: right; color: #28a745; font-weight: bold;">$${r.comision.toLocaleString('de-DE', {minimumFractionDigits:2})}</td>
                            </tr>`;
                    });

                    granTotalMonto += subMonto;
                    granTotalComision += subCom;
                }
            }

            tableHtml += `
                <tr style="background-color: #212529; color: #ffc107; font-weight: bold;">
                    <td colspan="3" style="text-align: right; padding: 12px;">TOTAL GENERAL:</td>
                    <td style="text-align: right; padding: 12px;">$${granTotalMonto.toLocaleString('de-DE', {minimumFractionDigits:2})}</td>
                    <td style="text-align: right; padding: 12px;">$${granTotalComision.toLocaleString('de-DE', {minimumFractionDigits:2})}</td>
                </tr>
            </tbody></table>`;

            container.innerHTML = tableHtml;
        }

        // 4. INICIALIZACIÓN DE LA SECCIÓN
        export function initSuperISection() {
            const pdfBtn = document.getElementById('superi-pdf-btn');
            const backBtn = document.getElementById('superi-back-dashboard');
            const generateBtn = document.getElementById('superi-generate-btn');
            const yearSelect = document.getElementById('superi-filter-year');

            // Poblamos años
            if (yearSelect) {
                const currentYear = new Date().getFullYear();
                yearSelect.innerHTML = '';
                for (let i = 0; i < 5; i++) {
                    const opt = document.createElement('option');
                    opt.value = currentYear - i;
                    opt.textContent = currentYear - i;
                    yearSelect.appendChild(opt);
                }
            }

            if (backBtn) backBtn.onclick = () => Ut.switchSection('dashboard-section');

            if (generateBtn) {
                generateBtn.onclick = () => {
                    const month = document.getElementById('superi-filter-month').value;
                    const year = document.getElementById('superi-filter-year').value;
                    prepareReportData(month, year);
                };
            }

            if (pdfBtn) {
                pdfBtn.onclick = () => {
                    if (!lastDataGenerated) {
                        Ut.showMessage('warning', 'Primero debes "Generar" el reporte.');
                        return;
                    }
                    exportToPDF(lastDataGenerated, lastPeriod.month, lastPeriod.year);
                };
            }

            const txtBtn = document.getElementById('superi-txt-btn');
            if (txtBtn) {
                txtBtn.onclick = () => {
                    if (!lastDataGenerated) {
                        Ut.showMessage('warning', 'Primero genera el reporte en pantalla.');
                        return;
                    }
                    // Llamada a la función TXT
                    exportToTXT(lastDataGenerated, lastPeriod.month, lastPeriod.year);
                };
            }


        }

        // 5. FUNCIÓN PDF (Asegúrate de tener esta función definida abajo o importada)
        export function exportToPDF(data, month, year) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('l', 'mm', 'a4'); // 'l' para horizontal (Landscape)

            // 1. Encabezado Oficial
            doc.setFontSize(16);
            doc.setTextColor(0, 77, 153);
            doc.text(NOMBRE_CORRETAJE, 14, 15);
            
            doc.setFontSize(11);
            doc.setTextColor(80);
            doc.text(`REPORTE DE COMISIONES - PERIODO: ${month}/${year}`, 14, 22);

            // 2. Construcción de la Data para la Tabla
            const tableRows = [];
            let granTotalMonto = 0;
            let granTotalComision = 0;

            // Recorremos las Aseguradoras
            for (const [aseguradora, ramos] of Object.entries(data)) {
                // Añadimos una fila de separación por Aseguradora
                tableRows.push([
                    { content: `ASEGURADORA: ${aseguradora}`, colSpan: 5, styles: { fillColor: [220, 220, 220], fontStyle: 'bold' } }
                ]);

                // Recorremos los Ramos dentro de esa aseguradora
                for (const [ramo, recibos] of Object.entries(ramos)) {
                    let subMonto = 0;
                    let subCom = 0;

                    recibos.forEach(r => {
                        subMonto += r.monto;
                        subCom += r.comision;
                        tableRows.push([
                            r.cliente,
                            `${r.polizaId} / ${r.reciboNum}`,
                            r.fecha,
                            `$ ${r.monto.toLocaleString('de-DE', {minimumFractionDigits: 2})}`,
                            `$ ${r.comision.toLocaleString('de-DE', {minimumFractionDigits: 2})}`
                        ]);
                    });
                    
                    granTotalMonto += subMonto;
                    granTotalComision += subCom;
                }
            }

            // Fila de Totales Finales
            tableRows.push([
                { content: 'TOTAL GENERAL', colSpan: 3, styles: { halign: 'right', fillColor: [0, 77, 153], textColor: [255, 255, 255], fontStyle: 'bold' } },
                { content: `$ ${granTotalMonto.toLocaleString('de-DE', {minimumFractionDigits: 2})}`, styles: { fillColor: [0, 77, 153], textColor: [255, 255, 255], fontStyle: 'bold' } },
                { content: `$ ${granTotalComision.toLocaleString('de-DE', {minimumFractionDigits: 2})}`, styles: { fillColor: [0, 77, 153], textColor: [255, 255, 255], fontStyle: 'bold' } }
            ]);

            // 3. Generar la Tabla usando el plugin autoTable
            doc.autoTable({
                startY: 30,
                head: [['CLIENTE', 'PÓLIZA / RECIBO', 'FECHA PAGO', 'MONTO RECIBO', 'COMISIÓN']],
                body: tableRows,
                theme: 'grid',
                headStyles: { fillColor: [0, 77, 153], fontSize: 9 },
                styles: { fontSize: 8, cellPadding: 2 },
                columnStyles: {
                    3: { halign: 'right' },
                    4: { halign: 'right' }
                }
            });

            // 4. Guardar
            doc.save(`Reporte_SuperI_${month}_${year}.pdf`);
        }

        export function exportToTXT(data, month, year) {
            // 1. Definir encabezados (puedes ajustarlos según lo pida la Super)
            let txtContent = "Cliente;Poliza_Recibo;Fecha_Pago;Monto_Recibo;Comision_Corretaje\r\n";

            // 2. Recorrer la data igual que en el PDF
            for (const [aseguradora, ramos] of Object.entries(data)) {
                for (const [ramo, recibos] of Object.entries(ramos)) {
                    recibos.forEach(r => {
                        // Limpiar el nombre del cliente de posibles ";" para no romper columnas
                        const clienteLimpio = r.cliente.replace(/;/g, '');
                        
                        // Formatear la línea: usamos punto decimal para los números
                        const linea = [
                            clienteLimpio,
                            `${r.polizaId}/${r.reciboNum}`,
                            r.fecha,
                            r.monto.toFixed(2),
                            r.comision.toFixed(2)
                        ].join(';'); // Unir con punto y coma

                        txtContent += linea + "\r\n";
                    });
                }
            }

            // 3. Crear el "Blob" (el archivo en memoria)
            const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
            const url = window.URL.createObjectURL(blob);
            
            // 4. Disparar la descarga automática
            const link = document.createElement('a');
            link.href = url;
            link.download = `SUPERI_DATA_${month}_${year}.txt`;
            document.body.appendChild(link);
            link.click();
            
            // 5. Limpieza
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        }

        