

import { DataService } from "./scripts.mjs";
import { AuthService } from "./11_LoggingDef.mjs";
import { localDatabase } from "./scripts.mjs"; 

import * as Principal from "./scripts.mjs";
import * as FltBg from "./3_FiltBudg.mjs";
import * as Clt from "./5_Clients.mjs";
import * as Crs from './6_Carriers.mjs';
import * as Agts from './7_Agents.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';



// =========================================================================

let primaRamoChartInstance = null; // Variable para controlar la instancia de Chart.js
let primaAseguradoraChartInstance = null; // Variable para controlar la instancia de Chart.js
let comisionRamoChartInstance = null; // Variable para controlar la instancia de Chart.js
let comisionAseguradoraChartInstance = null; // NUEVA variable global
let primaAnualChartInstance = null; // NUEVA
let primaReciboStPolizaChartInstance = null; // ⭐️ NUEVA ⭐️
let primaEstatusRcbChartInstance = null;
let primaTipoPolizaChartInstance = null; // ⭐️ NUEVA ⭐️





// =========================================================================
//Dashboard Principal - Filtros
// =========================================================================

    // Filtros de actualización
    // =========================================================================

    export async function updateFilterOptions() {
        const insurerFilter = document.getElementById('filter-insurer');
        const ramoFilter = document.getElementById('filter-ramo');
        const clientFilter = document.getElementById('filter-client');
        const agentFilter = document.getElementById('filter-agent');
        // ⭐️ NUEVO: Referencia al filtro de grupo ⭐️
        const groupFilter = document.getElementById('filter-dashboard-group');

        if (!agentFilter) {
            console.warn("Elemento 'filter-agent' no encontrado. Saltando la actualización.");
            return; 
        }

        // OBTENER DATA Y USUARIO
        const persistentRamosObject = await DataService.getRamos();
        const agentesArray = await DataService.getAgentes(); 
        const user = AuthService.getCurrentUser();
        
        const agentFilterContainer = agentFilter.closest('.filter-item'); 
        // ⭐️ NUEVO: Contenedor del filtro de grupo ⭐️
        const groupFilterContainer = groupFilter ? groupFilter.closest('.filter-item') : null;

        const persistentRamoNames = Object.values(persistentRamosObject).map(ramo => ramo.nombre);
        const selectedRamos = [...ramoFilter.options].filter(option => option.selected).map(option => option.value);

        // Limpiar Filtros
        insurerFilter.innerHTML = '<option value="todos">Todos</option>';
        ramoFilter.innerHTML = ''; 
        clientFilter.innerHTML = '<option value="todos">Todos</option>';
        agentFilter.innerHTML = ''; 
        if (groupFilter) groupFilter.innerHTML = '<option value="todos">Todos los Grupos</option>';

        const data = localDatabase;
        const insurers = new Set();
        const clients = new Set();
        const dynamicRamos = new Set();
        const groups = new Set(); // ⭐️ NUEVO: Set para grupos únicos

        Object.values(data.polizas).forEach(p => {
            if (p.id_aseguradora) {
                const insurerName = data.aseguradoras[p.id_aseguradora]?.nombre || p.id_aseguradora;
                insurers.add(insurerName);
            }
            if (p.id_cliente) {
                const clientName = data.clientes[p.id_cliente]?.nombre || p.id_cliente;
                clients.add(clientName);
            }
            if (p.ramo) dynamicRamos.add(p.ramo);
        });

        // Llenado de Ramos, Aseguradoras y Clientes (Sin cambios)
        const allOption = document.createElement('option');
        allOption.value = 'todos';
        allOption.textContent = 'Todos';
        ramoFilter.appendChild(allOption);

        new Set([...persistentRamoNames, ...dynamicRamos]).forEach(ramo => {
            const option = document.createElement('option');
            option.value = ramo;
            option.textContent = ramo;
            if (selectedRamos.includes(ramo)) option.selected = true;
            ramoFilter.appendChild(option);
        });

        insurers.forEach(name => {
            const opt = new Option(name, name);
            insurerFilter.add(opt);
        });

        clients.forEach(name => {
            const opt = new Option(name, name);
            clientFilter.add(opt);
        });

        // ⭐️ LÓGICA DE GRUPOS Y AGENTES POR ROL ⭐️

        if (user && (user.role === 'ADMIN' || user.role === 'MANAGER')) {
            // 1. ADMIN / MANAGER: Mostrar ambos filtros
            
            // Llenar Grupos
            agentesArray.forEach(a => { if(a.grupo) groups.add(a.grupo.trim()); });
            groups.forEach(g => {
                const opt = new Option(g, g);
                if (groupFilter) groupFilter.add(opt);
            });

            // Llenar Agentes
            agentFilter.innerHTML = '<option value="todos">Todos los Agentes</option>';
            agentesArray.sort((a, b) => a.nombre.localeCompare(b.nombre)).forEach(agente => {
                const opt = new Option(agente.nombre, agente.id_agente);
                agentFilter.add(opt);
            });

            if (agentFilterContainer) agentFilterContainer.style.display = 'block';
            if (groupFilterContainer) groupFilterContainer.style.display = 'block';

        } else if (user && user.role === 'AGENT') {
            // 2. AGENTE: Ocultar ambos y forzar sus valores
            
            const currentAgent = agentesArray.find(a => String(a.id_agente) === String(user.agentId));
            const agentName = currentAgent ? currentAgent.nombre : user.name;
            const agentGroup = currentAgent ? (currentAgent.grupo || "Sin Grupo") : "Sin Grupo";

            // Forzar Agente
            agentFilter.innerHTML = `<option value="${user.agentId}">${agentName}</option>`;
            agentFilter.value = user.agentId; 

            // Forzar Grupo
            if (groupFilter) {
                groupFilter.innerHTML = `<option value="${agentGroup}">${agentGroup}</option>`;
                groupFilter.value = agentGroup;
            }

            if (agentFilterContainer) agentFilterContainer.style.display = 'none';
            if (groupFilterContainer) groupFilterContainer.style.display = 'none';

        } else {
            // 3. Default
            if (agentFilterContainer) agentFilterContainer.style.display = 'block';
            if (groupFilterContainer) groupFilterContainer.style.display = 'block';
        }
    }

    export async function applyFilters() {
        // 1. Obtener los valores de los filtros
        const selectedRamos = [...document.getElementById('filter-ramo').options]
            .filter(option => option.selected)
            .map(option => option.value);
        const insurerFilter = document.getElementById('filter-insurer').value;
        const clientFilter = document.getElementById('filter-client').value;
        const typeFilter = document.getElementById('filter-type').value;
        const statusFilter = document.getElementById('filter-status').value;
        const agentFilter = document.getElementById('filter-agent').value; 
        const yearFilter = document.getElementById('filter-year').value;
        
        // ⭐️ NUEVO: Capturar el filtro de Grupo ⭐️
        const groupFilter = document.getElementById('filter-dashboard-group')?.value || 'todos';

        // OBTENER DATA BASE
        const basePolicies = await DataService.getPolizas(); 
        const baseRecibos = await DataService.getRecibos();
        const agentesMap = localDatabase.agentes || {}; // Mapa para cruzar ID_Agente -> Grupo

        const today = new Date();
        const currentYear = today.getFullYear();
        const previousYear = currentYear - 1;
        const oldpreviousYear = currentYear - 2;

        // 2. Filtrar las pólizas
        let filteredPolicies = Object.values(basePolicies).filter(p => {
            const matchesRamo = selectedRamos.length === 0 || selectedRamos.includes('todos') || selectedRamos.includes(p.ramo);
            const matchesInsurer = insurerFilter === 'todos' || (localDatabase.aseguradoras[p.id_aseguradora] && localDatabase.aseguradoras[p.id_aseguradora].nombre === insurerFilter);
            const matchesClient = clientFilter === 'todos' || (localDatabase.clientes[p.id_cliente] && localDatabase.clientes[p.id_cliente].nombre === clientFilter);
            const matchesType = typeFilter === 'todos' || p.tipo_poliza === typeFilter;
            const matchesStatus = statusFilter === 'todos' || p.estatus === statusFilter;
            const matchesAgent = agentFilter === 'todos' || p.id_agente === agentFilter; 
            
            // ⭐️ NUEVO: Lógica de Filtro de Grupo para Pólizas ⭐️
            const agenteInfo = agentesMap[p.id_agente];
            //console.log("agenteInfo.grupo: ",agenteInfo.grupo," = groupFilter: ",groupFilter);
            const matchesGroup = groupFilter === 'todos' || (agenteInfo && agenteInfo.grupo === groupFilter);

            let x = new Date(p.fecha_inicio).getFullYear();
            const matchesYear = (yearFilter === 'todos') ||
                (yearFilter === 'actual' && x === currentYear) ||
                (yearFilter === 'anterior' && x === previousYear) ||
                (yearFilter === 'previo' && x === oldpreviousYear);

            // Se agrega matchesGroup a la condición final
            return matchesRamo && matchesInsurer && matchesClient && matchesType && matchesStatus && matchesYear && matchesAgent && matchesGroup;    
        });

        // 3. Filtrar los recibos
        let filteredRecibos = Object.values(baseRecibos).filter(r => {
            const matchesRamo = selectedRamos.length === 0 || selectedRamos.includes('todos') || selectedRamos.includes(r.ramo);
            const matchesInsurer = insurerFilter === 'todos' || (localDatabase.aseguradoras[r.id_aseguradora] && localDatabase.aseguradoras[r.id_aseguradora].nombre === insurerFilter);
            const matchesClient = clientFilter === 'todos' || (localDatabase.clientes[r.id_cliente] && localDatabase.clientes[r.id_cliente].nombre === clientFilter);
            const matchesType = typeFilter === 'todos' || r.tipo_poliza === typeFilter;
            const matchesStatus = statusFilter === 'todos' || r.estatus === statusFilter;
            const matchesAgent = agentFilter === 'todos' || r.id_agente === agentFilter; 

            // ⭐️ NUEVO: Lógica de Filtro de Grupo para Recibos ⭐️
            const agenteInfo = agentesMap[r.id_agente];
            const matchesGroup = groupFilter === 'todos' || (agenteInfo && agenteInfo.grupo === groupFilter);
            
            let x = new Date(r.fecha_estatus_recibo).getFullYear();
            const matchesYear = (yearFilter === 'todos') ||
                (r.recibo_estatus === 'Pagado' &&
                ((yearFilter === 'actual' && x === currentYear) ||
                (yearFilter === 'anterior' && x === previousYear) ||
                (yearFilter === 'previo' && x === oldpreviousYear)));

            // Se agrega matchesGroup a la condición final
            return matchesRamo && matchesInsurer && matchesClient && matchesType && matchesStatus && matchesYear && matchesAgent && matchesGroup;    
        });

        // 4. Renderizar los KPIs y los gráficos
        renderKpis(filteredPolicies);
        renderKpisR(filteredRecibos);
        renderPrimaRamoChart(filteredRecibos);
        renderPrimaAseguradoraChart(filteredRecibos);
        renderComisionRamoChart(filteredRecibos);
        renderComisionAseguradoraChart(filteredRecibos); 
        renderPrimaAnualChart(filteredRecibos);
        renderPrimaReciboStPolizaChart(filteredRecibos);
        renderPrimaEstatusRcbChart(filteredRecibos);
        renderPrimaTipoPolizaChart(filteredRecibos);
    }

    export async function renderDashboard() {
        
        // ⭐️ CRÍTICO FIX: Eliminamos la lógica de cargar polizas/recibos y renderizar KPIs/Gráficos
        // porque applyFilters() lo hará por nosotros, respetando los filtros de UI.

        // 1. Aplicar filtros de UI. 
        // Esta llamada leerá el estado actual de los filtros de la interfaz de usuario
        // y forzará el re-renderizado de KPIs y Gráficos con la data filtrada.
        await applyFilters(); 
        
        // 2. Refrescar el Dashboard de Presupuestos (que también usa DataService filtrado)
        FltBg.refreshBudgetDashboard(); 
    }






    //Rederizado para los filtros 
    // =========================================================================
    export function renderKpis(policies) {
        // Inicializar los valores de los KPIs
        //console.log("renderKpis recibio: ", policies.length," polizas")
        const totalClients = new Set(policies.map(p => p.id_cliente)).size;
        const totalPolicies = policies.length;
        const totalInsurers = new Set(policies.map(p => p.id_aseguradora)).size;
        
        let totalPremiums = 0;
        //let totalCommissions = 0;
        //let totalPaidReceipts = 0;


        policies.forEach(policy => {
            totalPremiums += parseFloat(policy.prima || 0);
        });

        policies.forEach(p => {
           
            // Verificamos si el recibo está pagado antes de sumar a las comisiones
            //if (p.recibo_estatus === 'Pagado') {
            //    totalCommissions += parseFloat(p.recibo_monto || 0) * (parseFloat(p.comision_pct || 0) / 100);
            //    totalPaidReceipts += parseFloat(p.recibo_monto || 0);
            //}
        });


        // Actualizar los elementos del DOM con los valores de los KPIs
        document.getElementById('kpi-clients').textContent = totalClients;
        document.getElementById('kpi-policies').textContent = totalPolicies;
        document.getElementById('kpi-insurers').textContent = totalInsurers;
        document.getElementById('kpi-premiums').textContent = `$${totalPremiums.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        //document.getElementById('kpi-commissions').textContent = `$${totalCommissions.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        //document.getElementById('kpi-paid-receipts').textContent = `$${totalPaidReceipts.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

        // Ajustar el tamaño de fuente si el número es muy largo
        document.querySelectorAll('.kpi-value').forEach(kpi => {
            if (kpi.textContent.length > 10) {
                kpi.classList.add('long-value');
            } else {
                kpi.classList.remove('long-value');
            }
        });
        }

    export function renderKpisR(recibos) {
        // Inicializar los valores de los KPIs
        //console.log("renderKpisR recibio: ", recibos.length,"recibos")
        //const totalClients = new Set(policies.map(p => p.id_cliente)).size;
        //const totalPolicies = policies.length;
        //const totalInsurers = new Set(policies.map(p => p.id_aseguradora)).size;
        
        //let totalPremiums = 0;
        let totalCommissions = 0;
        let totalPaidReceipts = 0;
        let totalAgtCommissions = 0;


        //policies.forEach(policy => {
        //    totalPremiums += parseFloat(policy.prima || 0);
        //});

        recibos.forEach(r => {
            // Verificamos si el recibo está pagado antes de sumar a las comisiones
            if (r.recibo_estatus === 'Pagado') {
                totalCommissions += parseFloat(r.recibo_monto || 0) * (parseFloat(r.comision_pct || 0) / 100);
                totalPaidReceipts += parseFloat(r.recibo_monto || 0);
                if (r.agent_paidCom_st === 'Pagado') {
                    totalAgtCommissions += parseFloat(r.agent_paidmentcomision || 0);
                }
            }
        });


        // Actualizar los elementos del DOM con los valores de los KPIs
        document.getElementById('kpi-commissions').textContent = `$${totalCommissions.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('kpi-paid-receipts').textContent = `$${totalPaidReceipts.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('kpi-agents-commissions').textContent = `$${totalAgtCommissions.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

        
        // Ajustar el tamaño de fuente si el número es muy largo
        document.querySelectorAll('.kpi-value').forEach(kpi => {
            if (kpi.textContent.length > 10) {
                kpi.classList.add('long-value');
            } else {
                kpi.classList.remove('long-value');
            }
        });
        }

    /* Dibuja el gráfico de Primas de Recibos Pagados por Ramo.
    * @param {Array<Object>} filteredPolicies - La lista de pólizas después de aplicar los filtros.
    */
    export async function renderPrimaRamoChart(filteredPolicies) {
        const ctx = document.getElementById('primaRamoChart');
        if (!ctx) return;
        
        // 1. Obtener los datos agrupados
        const { labels, data } = await DataService.calculatePrimaByRamo(filteredPolicies);

        // 2. Destruir la instancia anterior (crucial para que los filtros funcionen)
        if (primaRamoChartInstance) {
            primaRamoChartInstance.destroy();
        }

        // 3. Definición de colores
        const defaultColors = [
            'rgba(0, 77, 153, 0.8)',   // Azul oscuro
            'rgba(40, 167, 69, 0.8)',  // Verde
            'rgba(255, 193, 7, 0.8)',  // Amarillo/Dorado
            'rgba(220, 53, 69, 0.8)',  // Rojo
            'rgba(108, 117, 125, 0.8)',// Gris
            'rgba(23, 162, 184, 0.8)', // Cyan
            'rgba(253, 126, 20, 0.8)',  // Naranja
            'rgba(111, 66, 193, 0.8)',   // Morado
            'rgba(4, 97, 26, 0.8)',   // Verde Oscuro
            'rgba(128, 0, 128, 0.8)',  // Púrpura
            'rgba(255, 20, 147, 0.8)', // Rosa
            'rgba(128, 128, 128, 0.8)', // Gris Medio
            'rgba(0, 0, 255, 0.8)',    // Azul
            'rgba(0, 128, 0, 0.8)',    // Verde
            'rgba(255, 0, 0, 0.8)',     // Rojo Brillante
            'rgba(255, 165, 0, 0.8)',  // Naranja Brillante
            'rgba(75, 0, 130, 0.8)',   // Índigo
            'rgba(255, 192, 203, 0.8)', // Rosa Claro
            'rgba(210, 180, 140, 0.8)', // Marrón Claro
            'rgba(0, 255, 255, 0.8)'   // Cian Brillante
        ];
        const backgroundColors = labels.map((_, index) => defaultColors[index % defaultColors.length]);


        // 4. Crear el nuevo gráfico de barras
        primaRamoChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Prima Recibo Pagado',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: backgroundColors.map(c => c.replace('0.8', '1')), // Borde más sólido
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                scales: {   
                    x:{
                        ticks:{
                            font: {
                                size: 7
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Monto de Prima Pagada ($)',
                            font: {
                                size: 7,
                            }
                        },
                        ticks: {
                            callback: function(value) {
                                // Formateo de moneda en el eje Y (sin decimales)
                                return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value);
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false 
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                // Formateo de moneda en el tooltip
                                if (context.parsed.y !== null) {
                                    label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }
            
    /**
     * Dibuja el gráfico de Primas de Recibos Pagados por Aseguradora.
     * @param {Array<Object>} filteredPolicies - La lista de pólizas después de aplicar los filtros.
     */
    export async function renderPrimaAseguradoraChart(filteredPolicies) {
        const ctx = document.getElementById('primaAseguradoraChart');
        if (!ctx) return;
        
        // 1. Obtener los datos agrupados
        const { labels, data } = await DataService.calculatePrimaByAseguradora(filteredPolicies);
        // 2. Destruir la instancia anterior (si existe)
        if (primaAseguradoraChartInstance) {
            primaAseguradoraChartInstance.destroy();
        }

        // 3. Generación de colores
        const defaultColors = [
            'rgba(0, 77, 153, 0.8)',   // Azul oscuro
            'rgba(40, 167, 69, 0.8)',  // Verde
            'rgba(255, 193, 7, 0.8)',  // Amarillo/Dorado
            'rgba(220, 53, 69, 0.8)',  // Rojo
            'rgba(108, 117, 125, 0.8)',// Gris
            'rgba(23, 162, 184, 0.8)', // Cyan
            'rgba(253, 126, 20, 0.8)',  // Naranja
            'rgba(111, 66, 193, 0.8)',   // Morado
            'rgba(4, 97, 26, 0.8)',   // Verde Oscuro
            'rgba(128, 0, 128, 0.8)',  // Púrpura
            'rgba(255, 20, 147, 0.8)', // Rosa
            'rgba(128, 128, 128, 0.8)', // Gris Medio
            'rgba(0, 0, 255, 0.8)',    // Azul
            'rgba(0, 128, 0, 0.8)',    // Verde
            'rgba(255, 0, 0, 0.8)',     // Rojo Brillante
            'rgba(255, 165, 0, 0.8)',  // Naranja Brillante
            'rgba(75, 0, 130, 0.8)',   // Índigo
            'rgba(255, 192, 203, 0.8)', // Rosa Claro
            'rgba(210, 180, 140, 0.8)', // Marrón Claro
            'rgba(0, 255, 255, 0.8)'   // Cian Brillante
        ];
        const backgroundColors = labels.map((_, index) => defaultColors[index % defaultColors.length]);


        // 4. Crear el nuevo gráfico de barras
        primaAseguradoraChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Prima Recibo Pagado',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: backgroundColors.map(c => c.replace('0.8', '1')),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                scales: {
                        x:{
                        ticks:{
                            font: {
                                size: 7
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Monto de Prima Pagada ($)',
                            font: {
                                size: 7,
                            }
                        },
                        ticks: {
                            callback: function(value) {
                                // Formateo de moneda
                                return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value);
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false 
                    },
                    title: {
                        // CORRECCIÓN PARA LAYOUT: Desactivar título interno (ya se usa el <h3>)
                        display: false, 
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                // Formateo de moneda en el tooltip
                                if (context.parsed.y !== null) {
                                    label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }
    
    /**
     * Dibuja el gráfico de Comisión de Recibos Pagados por Ramo.
     * @param {Array<Object>} filteredPolicies - La lista de pólizas después de aplicar los filtros.
     */
    export async function renderComisionRamoChart(filteredPolicies) {
        const ctx = document.getElementById('comisionRamoChart');
        if (!ctx) return;
        
        // 1. Obtener los datos agrupados (asumimos que DataService.calculateComisionByRamo ya existe y funciona)
        const { labels, data } = await DataService.calculateComisionByRamo(filteredPolicies);

        // 2. Destruir la instancia anterior
        if (comisionRamoChartInstance) {
            comisionRamoChartInstance.destroy();
        }

        // 3. Generación de colores
        const defaultColors = [
            'rgba(0, 77, 153, 0.8)',   // Azul oscuro
            'rgba(40, 167, 69, 0.8)',  // Verde
            'rgba(255, 193, 7, 0.8)',  // Amarillo/Dorado
            'rgba(220, 53, 69, 0.8)',  // Rojo
            'rgba(108, 117, 125, 0.8)',// Gris
            'rgba(23, 162, 184, 0.8)', // Cyan
            'rgba(253, 126, 20, 0.8)',  // Naranja
            'rgba(111, 66, 193, 0.8)',   // Morado
            'rgba(4, 97, 26, 0.8)',   // Verde Oscuro
            'rgba(128, 0, 128, 0.8)',  // Púrpura
            'rgba(255, 20, 147, 0.8)', // Rosa
            'rgba(128, 128, 128, 0.8)', // Gris Medio
            'rgba(0, 0, 255, 0.8)',    // Azul
            'rgba(0, 128, 0, 0.8)',    // Verde
            'rgba(255, 0, 0, 0.8)',     // Rojo Brillante
            'rgba(255, 165, 0, 0.8)',  // Naranja Brillante
            'rgba(75, 0, 130, 0.8)',   // Índigo
            'rgba(255, 192, 203, 0.8)', // Rosa Claro
            'rgba(210, 180, 140, 0.8)', // Marrón Claro
            'rgba(0, 255, 255, 0.8)'   // Cian Brillante
        ];
        const backgroundColors = labels.map((_, index) => defaultColors[index % defaultColors.length]);


        // 4. Crear el nuevo gráfico de barras
        comisionRamoChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Comisión Recibo Pagado',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: backgroundColors.map(c => c.replace('0.8', '1')),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                scales: {
                    x:{
                        ticks:{
                            font: {
                                size: 7
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Monto de Comisión Pagada ($)',
                            font: {
                                size: 7,
                            }
                        },
                        ticks: {
                            callback: function(value) {
                                // Formateo de moneda
                                return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value);
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false 
                    },
                    title: {
                        // 🚨 IMPORTANTE: Se desactiva el título interno para usar el H3 de HTML
                        display: false, 
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                // Formateo de moneda en el tooltip
                                if (context.parsed.y !== null) {
                                    label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }
                    
    /**
     * Dibuja el gráfico de Comisión de Recibos Pagados por Aseguradora.
     * @param {Array<Object>} filteredPolicies - La lista de pólizas después de aplicar los filtros.
     */
    export async function renderComisionAseguradoraChart(filteredPolicies) {
        const ctx = document.getElementById('comisionAseguradoraChart');
        if (!ctx) return;
        
        // 1. Obtener los datos agrupados
        const { labels, data } = await DataService.calculateComisionByAseguradora(filteredPolicies);

        // 2. Destruir la instancia anterior
        if (comisionAseguradoraChartInstance) {
            comisionAseguradoraChartInstance.destroy();
        }

        // 3. Generación de colores
        const defaultColors = [
            'rgba(0, 77, 153, 0.8)',   // Azul oscuro
            'rgba(40, 167, 69, 0.8)',  // Verde
            'rgba(255, 193, 7, 0.8)',  // Amarillo/Dorado
            'rgba(220, 53, 69, 0.8)',  // Rojo
            'rgba(108, 117, 125, 0.8)',// Gris
            'rgba(23, 162, 184, 0.8)', // Cyan
            'rgba(253, 126, 20, 0.8)',  // Naranja
            'rgba(111, 66, 193, 0.8)',   // Morado
            'rgba(4, 97, 26, 0.8)',   // Verde Oscuro
            'rgba(128, 0, 128, 0.8)',  // Púrpura
            'rgba(255, 20, 147, 0.8)', // Rosa
            'rgba(128, 128, 128, 0.8)', // Gris Medio
            'rgba(0, 0, 255, 0.8)',    // Azul
            'rgba(0, 128, 0, 0.8)',    // Verde
            'rgba(255, 0, 0, 0.8)',     // Rojo Brillante
            'rgba(255, 165, 0, 0.8)',  // Naranja Brillante
            'rgba(75, 0, 130, 0.8)',   // Índigo
            'rgba(255, 192, 203, 0.8)', // Rosa Claro
            'rgba(210, 180, 140, 0.8)', // Marrón Claro
            'rgba(0, 255, 255, 0.8)'   // Cian Brillante
        ];
        const backgroundColors = labels.map((_, index) => defaultColors[index % defaultColors.length]);


        // 4. Crear el nuevo gráfico de barras
        comisionAseguradoraChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Comisión Recibo Pagado',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: backgroundColors.map(c => c.replace('0.8', '1')),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                scales: {
                    x:{
                        ticks:{
                            font: {
                                size: 7
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Monto de Comisión Pagada ($)',
                            font: {
                                size: 7,
                            }
                        },
                        ticks: {
                            callback: function(value) {
                                // Formateo de moneda
                                return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value);
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false 
                    },
                    title: {
                        // 🚨 IMPORTANTE: Se desactiva el título interno para usar el H3 de HTML
                        display: false, 
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                // Formateo de moneda en el tooltip
                                if (context.parsed.y !== null) {
                                    label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }

    /**
     * Dibuja el gráfico de Barras de Prima de Recibos Pagados por Año.
     */
    export async function renderPrimaAnualChart(filteredPolicies) {
        const ctx = document.getElementById('primaAnualChart');
        if (!ctx) return;
        
        const { labels, data } = await DataService.calculatePrimaByAnual(filteredPolicies);

        if (primaAnualChartInstance) {
            primaAnualChartInstance.destroy();
        }

        primaAnualChartInstance = new Chart(ctx, {
            type: 'bar', // Mantenemos el estilo de BARRA
            data: {
                labels: labels,
                datasets: [{
                    label: 'Prima Recibo Pagado',
                    data: data,
                    backgroundColor: 'rgba(0, 77, 153, 0.8)', // Un color único para tendencia
                    borderColor: 'rgba(0, 77, 153, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                scales: {
                    x: {
                        //title: { display: true, text: 'Año de Pago' },
                        ticks: { font: { size: 7 } } 
                    },
                    y: {
                        beginAtZero: true,
                        title: { display: true, 
                            text: 'Monto de Prima Pagada ($)',
                            font:{
                                size:7
                            }
                        },
                        ticks: {
                            callback: function(value) {
                                return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value);
                            }
                        }
                    }
                },
                plugins: {
                    legend: { display: false },
                    title: { display: false }, 
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label + ': ' || '';
                                if (context.parsed.y !== null) {
                                    label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }

    /**
     * Dibuja el gráfico de Donut de Prima de Recibos Pagados por Status de Póliza.
     */
    export async function renderPrimaReciboStPolizaChart(filteredPolicies) {
        const ctx = document.getElementById('primaReciboStPoliza');
        if (!ctx) return;
        
        const { labels, data } = await DataService.calculatePrimaByStatusPoliza(filteredPolicies);

        if (primaReciboStPolizaChartInstance) {
            primaReciboStPolizaChartInstance.destroy();
        }

        // Colores por defecto, idealmente mapeados a los estatus de póliza
        const defaultColors = [
            'rgba(40, 167, 69, 0.8)',   // Vigente (Green)
            'rgba(255, 193, 7, 0.8)',   // Por Vencer (Yellow/Gold)
            'rgba(220, 53, 69, 0.8)',   // Cancelada (Red)
            'rgba(0, 77, 153, 0.8)'     // Otra
        ];
        const backgroundColors = labels.map((_, index) => defaultColors[index % defaultColors.length]);

        primaReciboStPolizaChartInstance = new Chart(ctx, {
            type: 'doughnut', // Tipo DONUT
            data: {
                labels: labels,
                datasets: [{
                    label: 'Prima Pagada',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: 'white',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                plugins: {
                    legend: {
                        position: 'bottom', // Mover la leyenda abajo para ahorrar espacio
                        labels: {
                            font: { size: 12 }
                        }
                    },
                    title: { display: false }, 
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let total = context.dataset.data.reduce((a, b) => a + b, 0);
                                let value = context.parsed;
                                let percentage = ((value / total) * 100).toFixed(1) + '%';
                                
                                let label = context.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                // Muestra monto y porcentaje
                                label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value) + ' (' + percentage + ')';
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }        

    /**
     * Dibuja el gráfico de Donut de Prima Total por Estatus del Recibo.
     */
    export async function renderPrimaEstatusRcbChart(filteredPolicies) {
        // ⭐️ CAMBIO 1: Buscar el nuevo ID del elemento canvas ⭐️
        const ctx = document.getElementById('primaEstatusRcbChart'); 
        if (!ctx) return;
        
        const { labels, data } = await DataService.calculatePrimaByEstatusRcb(filteredPolicies);

        // ⭐️ CAMBIO 2: Usar la nueva variable global de instancia ⭐️
        if (primaEstatusRcbChartInstance) {
            primaEstatusRcbChartInstance.destroy();
        }

        // Colores específicos para estatus (Pagado=Verde, Pendiente=Dorado, Anulado=Rojo)
        const statusColors = {
            'Pagado': 'rgba(40, 167, 69, 0.8)',      // Éxito (Verde)
            'Pendiente': 'rgba(255, 193, 7, 0.8)',   // Advertencia (Dorado)
            'Anulado': 'rgba(220, 53, 69, 0.8)',     // Peligro (Rojo)
            'Sin Estatus': 'rgba(108, 117, 125, 0.8)'// Gris
        };
        const backgroundColors = labels.map(label => statusColors[label] || 'rgba(108, 117, 125, 0.8)');

        // ⭐️ CAMBIO 3: Asignar la instancia a la nueva variable global ⭐️
        primaEstatusRcbChartInstance = new Chart(ctx, { 
                    type: 'doughnut', // Tipo DONUT
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'Prima Pagada',
                            data: data,
                            backgroundColor: backgroundColors,
                            borderColor: 'white',
                            borderWidth: 2
                        }]
                    },
            options: {
                        responsive: true,
                        maintainAspectRatio: false, 
                        plugins: {
                            legend: {
                                position: 'bottom', // Mover la leyenda abajo para ahorrar espacio
                                labels: {
                                    font: { size: 12 }
                                }
                            },
                            title: { display: false }, 
                            tooltip: {
                                callbacks: {
                                    label: function(context) {
                                        let total = context.dataset.data.reduce((a, b) => a + b, 0);
                                        let value = context.parsed;
                                        let percentage = ((value / total) * 100).toFixed(1) + '%';
                                        
                                        let label = context.label || '';
                                        if (label) {
                                            label += ': ';
                                        }
                                        // Muestra monto y porcentaje
                                        label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value) + ' (' + percentage + ')';
                                        return label;
                                    }
                                }
                            }
                        }
                    }
        });
    }
    /**
     * Dibuja el gráfico de Donut de Prima de Recibos Pagados por Tipo de Póliza.
     */
    export async function renderPrimaTipoPolizaChart(filteredPolicies) {
        const ctx = document.getElementById('primaTipoPolizaChart');
        if (!ctx) return;
        
        const { labels, data } = await DataService.calculatePrimaByTipoPoliza(filteredPolicies);

        if (primaTipoPolizaChartInstance) {
            primaTipoPolizaChartInstance.destroy();
        }

        const defaultColors = [
            'rgba(0, 77, 153, 0.8)',   // Azul oscuro
            'rgba(40, 167, 69, 0.8)',  // Verde
            'rgba(255, 193, 7, 0.8)',  // Dorado
            'rgba(220, 53, 69, 0.8)'   // Rojo
        ];
        const backgroundColors = labels.map((_, index) => defaultColors[index % defaultColors.length]);

        primaTipoPolizaChartInstance = new Chart(ctx, {
            type: 'doughnut', // Tipo DONUT
            data: {
                labels: labels,
                datasets: [{
                    label: 'Prima Pagada',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderColor: 'white',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false, 
                plugins: {
                    legend: {
                        position: 'bottom', // Leyenda abajo
                        labels: {
                            font: { size: 12 }
                        }
                    },
                    title: { display: false }, 
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let total = context.dataset.data.reduce((a, b) => a + b, 0);
                                let value = context.parsed;
                                let percentage = ((value / total) * 100).toFixed(1) + '%';
                                
                                let label = context.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                // Muestra monto y porcentaje
                                label += new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value) + ' (' + percentage + ')';
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }

// =========================================================================








