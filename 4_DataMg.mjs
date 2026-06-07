

import { DataService } from "./scripts.mjs";
import { localDatabase } from "./scripts.mjs"; 


import * as Ut from "./1_Utilities.mjs";
import * as Flt from "./2_Filters.mjs";
import * as FltBg from "./3_FiltBudg.mjs";
import * as Clt from "./5_Clients.mjs";
import * as Crs from './6_Carriers.mjs';
import * as Agts from './7_Agents.mjs';
import * as Plc from './8_Policy.mjs';
import * as Rcp from './9_Reciepts.mjs';
import * as Bdgt from './10_Budget.mjs';
import * as LgDf from './11_LoggingDef.mjs';
import * as SuperI from './12_SuperI.mjs';

import * as Principal from "./scripts.mjs";


// ===========================================================================
//Data Management Module Data de Prueba(Principal y Budget), Carga y Guardado
//Carga Inicial de Ramos desde DataService
// ===========================================================================



        //Carga Data de Prueba Principal y Budget
        // ===========================================================================
        async function generateTestData() { // ⭐️ Convertida a función asíncrona
            //console.log("Generando datos de prueba...");
            await Plc.initializeRamos();
            
            // 1. Obtener Ramos del DataService de forma asíncrona (CRÍTICO)
            const ramosObj = await DataService.getRamos();
            const ramosArray = Object.values(ramosObj); 
        
            // Limpieza de datos existentes
            localDatabase.clientes = {};
            localDatabase.aseguradoras = {};
            localDatabase.polizas = {};
            localDatabase.polizasHistoricas = {};
            // ⭐️ NUEVO: Inicializar colección de agentes
            localDatabase.agentes = {};
            localDatabase.recibos= {};
            localDatabase.paidCommissions= {};

            const nombresClientes = ["Juan Pérez", "María López", "Carlos García", "Ana Martínez", "Luis Rodríguez", "Sofía González", "José Fernández", "Isabel Díaz", "Francisco Ruiz", "Laura Hernández", "Diego Gómez", "Elena Castro", "Javier Soto", "Paula Torres", "Ricardo Vargas", "Carmen Ochoa", "Fernando Gil", "Gloria Serrano", "Antonio Morales", "Beatriz Ramos", "Jorge Cano", "Marta Blasco", "Pedro Nuñez", "Clara Vega", "Pablo Mendoza", "Valeria Rojas", "Manuel Castro", "Natalia Luna", "Sergio Ortega", "Adriana Fuentes"];
            const nombresAseguradoras = ["Seguros Proteger", "Asegura Ya", "Futuro Seguro", "Confianza Mutua", "Riesgos Cero", "El Fénix", "Unión Aseguradora", "Garantía Total", "Horizonte Seguros", "Tranquilidad S.A."];
            // ⭐️ NUEVO: Lista de nombres para Agentes
            const nombresAgentes = ["Roberto Agente", "Lucía Broker", "Marcos Vendedor", "Diana Asesora", "Esteban Consultor", "Patricia Seguros", "Felipe Ejecutivo", "Gabriela Intermediaria", "Héctor Comercial", "Inés Productora", "Kevin Asociado", "Lorena Especialista", "Mario Gestor", "Nadia Representante", "Oscar Ventas"];
            
            const estatusRecibo = ["Pendiente", "Pagado", "Anulado"];
            const tiposPoliza = ["Individual", "Colectiva"];
            
            // Generate 10 insurers
            for (let i = 1; i <= 10; i++) {
                const id = `A-${i.toString().padStart(3, '0')}`;
                localDatabase.aseguradoras[id] = { 
                    id_aseguradora: id,
                    nombre: nombresAseguradoras[i - 1] || `Aseguradora ${i}`,
                    contacto: `Contacto ${i}`,
                    telefono: `555-00${i.toString().padStart(2, '0')}`,
                    email: `aseguradora${i}@empresa.com`,
                    direccion: `Avenida Principal ${i}`,
                };
            }

            // ⭐️ NUEVO: Generar 15 Agentes
            for (let i = 1; i <= 15; i++) {
                const id = `AGT-${i.toString().padStart(3, '0')}`;
                localDatabase.agentes[id] = { 
                    id_agente: id,
                    nombre: nombresAgentes[i - 1] || `Agente ${i}`,
                    email: `agente${i}@empresa.com`,
                    telefono: `555-99${i.toString().padStart(2, '0')}`,
                    tipo: 'Interno', // Opcional: para futura clasificación
                    fecha_ingreso: new Date().toISOString().split('T')[0],
                    direccion: 'Esto es una prueba',
                    agent_paidmentcomision_pct: parseFloat((Math.random() * 5 + 25).toFixed(2)), // Comisión entre 10% y 15%
                    grupo: `General-${parseFloat((Math.random() * 5 + 1).toFixed(0))}`,
                    isUser:'1', //1 si es Usuario en el App ,0 si NO lo es.
                    idUser:id,
                    role:'AGENT',
                    password:'123'
                };

                localDatabase.users[id]= {
                    username: id,
                    password: "123", // La contraseña que pusiste en el input: value="123"
                    name: `${localDatabase.agentes[id].role} / ${id}`,
                    role: localDatabase.agentes[id].role, // O el rol que necesites para la lógica de permisos
                    isUser:"1" // isUser 1 es usuario del App, isUser 0 no es usuario
                }
            }

            // Generate 100 clients


            for (let i = 1; i <= 100; i++) {
                const id = `C-${i.toString().padStart(3, '0')}`;
                const idenf= Math.floor(Math.random() * Object.keys(localDatabase.agentes).length);
                const fecha_base = new Date();
                fecha_base.setFullYear(fecha_base.getFullYear() - 5); 
                fecha_base.setMonth(Math.floor(Math.random() * 12));
                fecha_base.setDate(Math.floor(Math.random() * 28));
                //console.log("Generando cliente", id, idenf,Object.values(localDatabase.agentes)[idenf].id_agente);
                localDatabase.clientes[id] = { 
                    id_cliente: id,
                    nombre: nombresClientes[Math.floor(Math.random() * nombresClientes.length)] + ` (Cliente ${i})`,
                    email: `cliente${i}@email.com`,
                    id_agente : idenf >= 0 ? Object.values(localDatabase.agentes)[idenf].id_agente : null, // Asignar un agente aleatorio o null
                    telefono: `555-01${i.toString().padStart(2, '0')}`,
                    direccion: `Calle Falsa ${i}`,
                    fecha_creacion: fecha_base.toISOString().split('T')[0],
                    fecha_modificacion: fecha_base.toISOString().split('T')[0]
                };
            }

            // Generate policies for each client
            let policyCounter = 1;
            const clientIds = Object.keys(localDatabase.clientes);
            const insurerIds = Object.keys(localDatabase.aseguradoras);
            // ⭐️ NUEVO: Obtener IDs de agentes generados
            const agentIds = Object.keys(localDatabase.agentes);
            
            for (const clientId of clientIds) { 
                // Generate a random number of policies per client (1 to 10)
                const numberOfPolicies = Math.floor(Math.random() * 20) + 1;
                
                for (let i = 0; i < numberOfPolicies; i++) {
                    const policyId = `P-${policyCounter.toString().padStart(4, '0')}`;
                    
                    // Random dates
                    const startDate = new Date();
                    startDate.setFullYear(startDate.getFullYear() - Math.floor(Math.random() * 5)); 
                    startDate.setMonth(Math.floor(Math.random() * 12));
                    startDate.setDate(Math.floor(Math.random() * 28));

                    const endDate = new Date(startDate);
                    endDate.setFullYear(startDate.getFullYear() + Math.floor(Math.random() * 3) + 1); 
                    
                    const renewalDate = new Date(endDate);

                    // 1. Definimos la fecha de hoy para comparar
                    const hoyR = new Date();

                    // 2. Calculamos el límite superior para el recibo
                    // El recibo debe ser posterior al inicio, pero no puede ser posterior a "hoy" 
                    // ni posterior al fin de la póliza.
                    const limiteSuperior = (endDate.getTime() < hoyR.getTime()) ? endDate : hoyR;

                    // 3. Calculamos la diferencia en días entre el inicio y ese límite
                    const diffTime = limiteSuperior.getTime() - startDate.getTime();
                    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

                    let receiptDate;

                    if (diffDays > 0) {
                        // Si la póliza empezó en el pasado, el recibo es un día aleatorio entre inicio y el límite
                        const randomDaysIntoPolicy = Math.floor(Math.random() * diffDays);
                        receiptDate = new Date(startDate);
                        receiptDate.setDate(startDate.getDate() + randomDaysIntoPolicy);
                    } else {
                        // Si por alguna razón la póliza empieza hoy o en el futuro, 
                        // el recibo se marca con la fecha de inicio (o puedes decidir no crearlo)
                        receiptDate = new Date(startDate);
                    }

                    
                    const hoy = new Date()
                    const randomStatus = (renewalDate.getTime() > hoy.getTime()) ? "Vigente" : "Vencida";

                    //const randomReceiptStatus = estatusRecibo[Math.floor(Math.random() * estatusRecibo.length)];
                    const randomReceiptStatus = Ut.seleccionarValorStatusRecibo();
                    const randomPremium = (Math.random() * 20000) + 500; 
                    const randomCommission = (Math.random() * 5) + 10; //
                    
                    const randomRamoObj = ramosArray[Math.floor(Math.random() * ramosArray.length)];
                    const randomRamoId = randomRamoObj.id; 
                    
                    const randomInsurerId = insurerIds[Math.floor(Math.random() * insurerIds.length)];

                    // ⭐️ NUEVO: Seleccionar un agente aleatorio
                    const randomAgentId = window.data.clientes[clientId].id_agente || null;
                    const randomAgentName = localDatabase.agentes[randomAgentId].nombre || null;

                    // ⭐️ NUEVO: Seleccionar un tipo aleatorio
                    const randomTipoPoliza = tiposPoliza[Math.floor(Math.random() * tiposPoliza.length)];


                    localDatabase.polizas[policyId] = { 
                        id_poliza: policyId,
                        id_cliente: clientId,
                        id_aseguradora: randomInsurerId,
                        // ⭐️ NUEVO: Guardar ID y Nombre del agente
                        id_agente: randomAgentId,
                        agente: randomAgentName, // Mantenemos el campo 'agente' para compatibilidad visual inmediata
                        tipo_poliza: randomTipoPoliza,
                        certificados: [],
                        ramo: randomRamoId,
                        id_licencia_individual: `LIC-${Math.floor(Math.random() * 100000).toString().padStart(5, '0')}`,
                        fecha_registro:startDate, 
                        fecha_inicio: startDate.toISOString().split('T')[0],
                        fecha_vencimiento: endDate.toISOString().split('T')[0],
                        fecha_renovacion: renewalDate.toISOString().split('T')[0],
                        prima: parseFloat(randomPremium.toFixed(2)), 
                        comision_pct: parseFloat(randomCommission.toFixed(2)), 
                        estatus: randomStatus,
                        numero_recibo: `RC-${policyCounter.toString().padStart(4, '0')}`,
                        recibo_monto: parseFloat(randomPremium.toFixed(2)), 
                        recibo_estatus: randomReceiptStatus, 
                        fecha_estatus_recibo: receiptDate.toISOString().split('T')[0],
                        observaciones: `Póliza generada automáticamente para pruebas.`,
                    };

                    let imageR=Ut.generateUniqueId('R');    
                    localDatabase.recibos[imageR] = {

                        id_recibo: imageR,
                        numero_recibo: `RC-${policyCounter.toString().padStart(4, '0')}`,
                        recibo_monto: parseFloat(randomPremium.toFixed(2)), 
                        recibo_estatus: randomReceiptStatus, 
                        fecha_estatus_recibo: receiptDate.toISOString().split('T')[0],
                        id_poliza: policyId,
                        ramo: randomRamoId,
                        tipo_poliza: randomTipoPoliza,
                        estatus: randomStatus,
                        fecha_inicio: startDate.toISOString().split('T')[0],
                        id_aseguradora: randomInsurerId,
                        id_agente: randomAgentId,
                        agente: randomAgentName,
                        id_cliente: clientId,
                        comision_pct: parseFloat(randomCommission.toFixed(2)),
                        agent_paidmentcomision_pct:localDatabase.agentes[randomAgentId].agent_paidmentcomision_pct,
                        agent_paidCom_st:randomReceiptStatus,
                        fecha_agent_paidCom_st:receiptDate.toISOString().split('T')[0],
                        agent_paidmentcomision:parseFloat((randomPremium*randomCommission/100)*(localDatabase.agentes[randomAgentId].agent_paidmentcomision_pct/100)).toFixed(2)
                    }

                    policyCounter++;
                }
            }
            Ut.showMessage('success', 'Datos de prueba (incluyendo Agentes) generados correctamente.');
            
            await Flt.updateFilterOptions();
            await Plc.renderPoliciesTable(); 
            await Flt.renderDashboard();    
            if (typeof Ut.updateSelectOptions === 'function') Ut.updateSelectOptions();
            let dataVersion = new Date().toISOString();
            //console.log("updateDataVersionDisplay",dataVersion);
            if (typeof Ut.updateDataVersionDisplay === 'function') Ut.updateDataVersionDisplay(dataVersion); 

            try {
                await Ut.executeDataOperation(async () => {
                    await new Promise(resolve => setTimeout(resolve, 50)); 
                    
                    localDatabase.polizasHistoricas = {};
                    localDatabase.presupuestos = {};
                    localDatabase.presupuestosCerrados = {};
                    localDatabase.stagedSegments = {};

                    return true; 
                });
                
                Ut.showMessage('success', 'Datos de prueba generados y guardados correctamente.');

                await Flt.updateFilterOptions();
                await Plc.renderPoliciesTable(); 
                await Flt.renderDashboard();
                await Ut.updateSelectOptions();

                
            } catch (error) {
                console.error("Error al generar y guardar datos de prueba:", error);
                Ut.showMessage('danger', `Error al guardar los datos de prueba: ${error.message || 'Error desconocido'}`);
            }

        }

        async function generateBudgetTestData() {
            //console.log("Generando datos de prueba para Presupuestos (Metas)...");

            const currentYear = new Date().getFullYear();
            const priorYear = currentYear - 1; 
            const passedYear = currentYear - 2; 
            
            const ramosMap = await DataService.getRamos();
            const aseguradorasMap = await DataService.getAseguradoras();
            const agentesMap = await DataService.getAgentes();

            console.log("generateBudgetTestData agentesMap", agentesMap);

            const ramosToUse = Object.keys(ramosMap).filter(r => r !== 'Todos').length > 0 ? Object.keys(ramosMap).filter(r => r !== 'Todos') : ['Auto', 'Vida'];
            const aseguradorasToUse = Object.keys(aseguradorasMap).filter(id => id !== 'Todos').length > 0 ? Object.keys(aseguradorasMap).filter(id => id !== 'Todos') : ['A-HDI', 'A-GNP'];
            const agentesToUse = Object.keys(agentesMap).filter(id => id !== 'Todos').length > 0 ? Object.keys(agentesMap).filter(id => id !== 'Todos') : ['Agente 1', 'Agente 2', 'Agente 3'];
            
            const tipos = ['Individual', 'Colectiva']; 
            const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            
            const yearsToGenerate = [passedYear, priorYear, currentYear]; 
            console.log("generateBudgetTestData yearsToGenerate", yearsToGenerate);

            localDatabase.presupuestos = {}; 
            let totalBudgetsCreated = 0;
            
            yearsToGenerate.forEach(targetYear => { 
                
                // Objeto para sumar y crear el registro GLOBAL
                const annualGlobalBudget = {
                    monthlyTargets: {},
                    monthlyComRecv: {}, // 🌟 ESTRUCTURA GLOBAL: Comisiones Recibidas
                    monthlyComAgnt: {}, // 🌟 ESTRUCTURA GLOBAL: Comisiones Agentes
                    targetAmount: 0,
                    targetComRecv: 0,
                    targetComAgnt: 0
                };

                agentesToUse.forEach(agentId => {
                    aseguradorasToUse.forEach(aseguradoraId => {
                        ramosToUse.forEach(ramo => {
                            tipos.forEach(tipo => {
                                
                                // 🌟 MAPAS MENSUALES PROPIOS DEL SEGMENTO INDIVIDUAL
                                const monthlyTargets = {}; 
                                const monthlyComRecv = {}; 
                                const monthlyComAgnt = {}; 

                                let totalBudget = 0;
                                let totalBComRecv = 0;
                                let totalBComAgnt = 0;

                                // Extraer el porcentaje de comisión pactado para el agente
                                const agentPct = parseFloat(agentesMap[agentId].agent_paidmentcomision_pct || 0) / 100;

                                MONTH_KEYS.forEach(monthKey => {
                                    const baseAmount = FltBg.getRandomBudgetAmount(1, 100) * (1 - (currentYear - targetYear) * 0.05);
                                    const prima = Math.round(baseAmount);
                                    
                                    // 1. Asignar Prima Mensual
                                    monthlyTargets[monthKey] = prima;
                                    totalBudget += prima;
                                    
                                    // 2. Calcular Comisión Recibida Mensual (Valor base)
                                    const intermedio = parseFloat((prima * (Math.random() * 5 + 10) / 100).toFixed(2));
                                    monthlyComRecv[monthKey] = intermedio;
                                    totalBComRecv += intermedio;
                                    
                                    // 3. Calcular Comisión Agente Mensual (En base a la recibida)
                                    const comisionAgenteMes = parseFloat((intermedio * agentPct).toFixed(2));
                                    monthlyComAgnt[monthKey] = comisionAgenteMes;
                                    totalBComAgnt += comisionAgenteMes;

                                    // 4. Acumular en los mapas del registro GLOBAL anual
                                    annualGlobalBudget.monthlyTargets[monthKey] = (annualGlobalBudget.monthlyTargets[monthKey] || 0) + prima;
                                    annualGlobalBudget.monthlyComRecv[monthKey] = (annualGlobalBudget.monthlyComRecv[monthKey] || 0) + intermedio;
                                    annualGlobalBudget.monthlyComAgnt[monthKey] = (annualGlobalBudget.monthlyComAgnt[monthKey] || 0) + comisionAgenteMes;
                                });

                                const id = `${targetYear}-${agentesMap[agentId].grupo}-${agentesMap[agentId].id_agente}-${aseguradoraId}-${ramo}-${tipo}`;
                                
                                // 📦 PERSISTENCIA EN EL ALMACÉN DE PRUEBAS CON LA NUEVA ARQUITECTURA
                                localDatabase.presupuestos[id] = {
                                    id: id,
                                    year: targetYear.toString(), 
                                    agent: agentesMap[agentId].id_agente,
                                    grupo: agentesMap[agentId].grupo,
                                    insurer: aseguradoraId, 
                                    ramo: ramo, 
                                    type: tipo, 
                                    
                                    // Mapas de Estacionalidad Mensual
                                    monthlyTargets: monthlyTargets, 
                                    monthlyComRecv: monthlyComRecv, // 🌟 NUEVO: Datos reales por mes
                                    monthlyComAgnt: monthlyComAgnt, // 🌟 NUEVO: Datos reales por mes
                                    
                                    // Totales Anuales Consolidados
                                    targetAmount: totalBudget,
                                    targetComRecv: parseFloat(totalBComRecv.toFixed(2)),
                                    targetComAgnt: parseFloat(totalBComAgnt.toFixed(2))
                                };

                                totalBudgetsCreated++;
                                annualGlobalBudget.targetAmount += totalBudget;
                                annualGlobalBudget.targetComRecv += totalBComRecv;
                                annualGlobalBudget.targetComAgnt += totalBComAgnt;
                            });
                        });
                    });
                });
                totalBudgetsCreated++;
            }); 

            FltBg.populateAllBudgetFilters();
            Ut.showMessage('success', `Generación de presupuestos completada: ${totalBudgetsCreated} segmentos creados con estacionalidad de comisiones.`);
        }


        export async function generateFakeData() {
            await generateTestData();
            await generateBudgetTestData();
        }


        // =========================================================================
        // Función para cargar y guardar datos usando File System Access API
        // =========================================================================

        // --- NEW: Load data from file using File System Access API ---
        export async function loadDataFromFile() {
            console.log("loadDataFromFile()")
            if (!window.showOpenFilePicker) {
                showMessage('error', 'Tu navegador no soporta esta función. Por favor, usa Chrome, Edge u Opera.');
                return;
            }
            try {
                const [fileHandle] = await window.showOpenFilePicker({
                    types: [{
                        description: 'Archivos JSON',
                        accept: {
                            'application/json': ['.json']
                        }
                    }]
                });
                const file = await fileHandle.getFile();
                const contents = await file.text();
                const parsedData = JSON.parse(contents);

                // COMIENZO DEL AJUSTE
                await DataService.loadAllData(parsedData); // <<-- AHORA USAMOS EL SERVICIO
                // FIN DEL AJUSTE
                
                let dataVersion = new Date(file.lastModified);
                updateDataVersionDisplay(dataVersion);
                Ut.showMessage('success', 'Datos cargados correctamente.');
                await Flt.updateFilterOptions();
                Flt.applyFilters();
                FltBg.populateAllBudgetFilters();
                await Ut.updateSelectOptions(); // Asegura que los selects se actualicen con la nueva data
                await Principal.renderAllSections(); // ⭐️ AÑADIR ESTA LÍNEA ⭐️

            } catch (e) {
                if (e.name !== 'AbortError') {
                    Ut.showMessage('error', `Error al cargar el archivo: ${e.message}`);
                } else {
                    Ut.showMessage('info', 'Carga de archivo cancelada.');
                }
            }
            console.log("Fin de loadDataFromFile()")
        }

        // --- NEW: Save data to file using File System Access API ---
        export async function saveDataToFile() {
            console.log("saveDataToFile()")
            if (!window.showSaveFilePicker) {
                Ut.showMessage('error', 'Tu navegador no soporta esta función. Por favor, usa Chrome, Edge u Opera.');
                return;
            }
            try {
                // COMIENZO DEL AJUSTE
                // Reemplazamos la creación de dataToSave con una llamada al DataService
                const dataToSave = await DataService.exportAllData(); 
                // FIN DEL AJUSTE
                

                const fileHandle = await window.showSaveFilePicker({
                    suggestedName: `seguros_data_${new Date().toISOString().split('T')[0]}.json`,
                    types: [{
                        description: 'Archivos JSON',
                        accept: {
                            'application/json': ['.json']
                        }
                    }]
                });
                const writable = await fileHandle.createWritable();
                await writable.write(JSON.stringify(dataToSave, null, 2));
                await writable.close();
                Ut.showMessage('success', 'Datos guardados correctamente.');
            } catch (e) {
                if (e.name !== 'AbortError') {
                    Ut.showMessage('error', `Error al guardar los datos: ${e.message}`);
                } else {
                    Ut.showMessage('info', 'Operación de guardado cancelada.');
                }
            }
            console.log("Fin de saveDataToFile()")
        }

                // NEW: Function to update the data version display
        export function updateDataVersionDisplay(dataVersion) {
             const versionElement = document.getElementById('data-version-info');
             if (dataVersion) {
                 versionElement.textContent = `Última actualización de datos: ${dataVersion.toLocaleString()}`;
                 versionElement.style.color = 'var(--primary-color)';
                 versionElement.style.fontWeight = 'bold';
             } else {
                 versionElement.textContent = 'No se ha cargado o generado data aún.';
                 versionElement.style.color = '#777';
                 versionElement.style.fontWeight = 'normal';
             }
        }


        // =========================================================================
        // Funciones para cargar y guardar datos en localStorage
        // =========================================================================    

        //Carga el estado completo de localDatabase en el localStorage del navegador.
        // Parece que no es usada debe dejarse en caso de necesitarla
        export function loadDataFromLocalStorage() {
            try {
                const storedData = localStorage.getItem('localDatabase');
                console.log("loadDataFromLocalStorage()",storedData);
                if (storedData) {
                    const parsedData = JSON.parse(storedData);
                    // Sobreescribe las propiedades del objeto localDatabase
                    Object.keys(localDatabase).forEach(key => {
                        if (parsedData[key]) {
                            // Solo si la clave existe en el objeto cargado
                            localDatabase[key] = parsedData[key];
                        }
                    });
                }
                
                // Carga la versión de datos
                dataVersion = localStorage.getItem('dataVersion') || new Date().toISOString();
                
                // Asumiendo que esta función existe para actualizar la UI
                if (typeof Ut.updateDataVersionDisplay === 'function') {
                    Ut.updateDataVersionDisplay(dataVersion);
                }

            } catch (e) {
                console.error("Error al cargar desde localStorage:", e);
            }
        }
        //Guarda el estado completo de localDatabase en el localStorage del navegador.
        export function saveDataToLocalStorage() {
            try {
                const serializedData = JSON.stringify(localDatabase); 
                
                // 🚨 EL CAMBIO CLAVE:
                // Si guardas en 'localDatabase' mientras 'gestorCarteraData' existe, 
                // el navegador suma AMBAS y explota. Debes SOBREESCRIBIR la pesada.
                localStorage.setItem('gestorCarteraData', serializedData);
                
                // Opcional: Borrar la otra por si acaso quedó algún rastro
                localStorage.removeItem('localDatabase'); 

                console.log(`✅ Guardado en gestorCarteraData: ${(serializedData.length / 1024).toFixed(2)} KB`);
            } catch (error) {
                console.error("Error al guardar en localStorage:", error);
                Ut.showMessage('danger', 'Error de cuota: El archivo es demasiado grande.');
            }
        }

        // =========================================================================


        // Salva historico local
        export function saveDataToLoc() {
        // Aseguramos que la base de datos histórica también se guarde
            localStorage.setItem('segurosData', JSON.stringify(data));
            Ut.showMessage('success', 'Datos guardados en su navegador.');
        }        

