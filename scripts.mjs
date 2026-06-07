


import * as Ut from './1_Utilities.mjs';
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



//---------------------------------------------------------------------------


const DATA_FILE_PATH = 'data/seguros_data_2026-02-04.json';
const STORAGE_KEY = 'gestorCarteraData';


        let currentUser=null;


        // --- Data and State Management ---
        // ... sus otras variables ...
        let isLiquidationInProgress = false; // ⭐️ NUEVO: Guarda contra doble ejecución ⭐️

        // NUEVO: Objeto que simula nuestra base de datos local temporalmente
        export const localDatabase = {
            clientes: {},
            aseguradoras: {},
            polizas: {},
            polizasHistoricas: {},
            ramos:{},
            presupuestos: {},
            presupuestosCerrados: {},
            stagedSegments: {},
            // <-- NUEVO: Para registrar las liquidaciones
            agentes: {},
            paidCommissions: {},
            // ⭐️ NUEVO OBJETO: Tabla de Recibos ⭐️
            recibos: {},
            users: {
                "demo": {
                    username: "demo",
                    password: "123", // La contraseña que pusiste en el input: value="123"
                    name: "Usuario Demo",
                    role: "ADMIN", // O el rol que necesites para la lógica de permisos
                    isUser:"1" // isUser 1 es usuario del App, isUser 0 no es usuario
                }
            }

        };
        
        // NUEVO: La capa de abstracción para la base de datos (futuro API)
        export const DataService = {

            // Users
            async getUsers() {
                // Simula una latencia de red para la llamada a la DB
                await new Promise(resolve => setTimeout(resolve, 50)); 
                return Object.values(localDatabase.users);
            },
            async saveUser(user) {
                // Simula el almacenamiento, asumiendo que el ID ya está en el objeto cliente
                await new Promise(resolve => setTimeout(resolve, 50));
                localDatabase.users[user.username] = user;
                return user;
            },
            async deleteUser(username) { 
                await new Promise(resolve => setTimeout(resolve, 50));
                delete localDatabase.users[username]; 
                
                // ⭐️ CORRECCIÓN CRÍTICA: Guardar la base de datos local
                DtMg.saveDataToLocalStorage(); 
                return true;
            },
            async getUserById(username) {
                // Simulación de latencia de API/DB
                await new Promise(resolve => setTimeout(resolve, 10)); 
                // Retorna el cliente, o undefined si no existe
                //return Object.values(localDatabase.users[username]);
                return localDatabase.users[username]; 
            },        

            // Clientes
            async getClientes() {
                // Simula una latencia de red para la llamada a la DB
                await new Promise(resolve => setTimeout(resolve, 50)); 
                return localDatabase.clientes;
            },
            async saveCliente(cliente) {
                // Simula el almacenamiento, asumiendo que el ID ya está en el objeto cliente
                await new Promise(resolve => setTimeout(resolve, 50));
                localDatabase.clientes[cliente.id_cliente] = cliente;
                return cliente;
            },
            async deleteClient(id_cliente) { 
                await new Promise(resolve => setTimeout(resolve, 50));
                delete localDatabase.clientes[id_cliente]; 
                
                // ⭐️ CORRECCIÓN CRÍTICA: Guardar la base de datos local
                DtMg.saveDataToLocalStorage(); 
                return true;
            },
            async getClienteById(id) {
                // Simulación de latencia de API/DB
                await new Promise(resolve => setTimeout(resolve, 10)); 
                // Retorna el cliente, o undefined si no existe
                return localDatabase.clientes[id]; 
            },

            // --- COPIAR Y PEGAR DENTRO DE LA SECCIÓN DE CLIENTES EN DATASERVICE ---
            async updateCliente(id_cliente, datosNuevos) {
                // 1. Simular la latencia de red de la base de datos (igual que tus otras funciones)
                await new Promise(resolve => setTimeout(resolve, 50));

                // 2. Verificar si el cliente realmente existe en el objeto localDatabase
                const clienteExistente = localDatabase.clientes[id_cliente];
                
                if (!clienteExistente) {
                    console.error(`[DataService] Error: No se encontró el cliente con ID: ${id_cliente}`);
                    return false;
                }

                // 3. Fusionar de forma segura el cliente existente con los nuevos cambios 
                // Esto mantiene intactos los campos como nombre, email, dirección, etc.
                localDatabase.clientes[id_cliente] = {
                    ...clienteExistente, // Conserva los datos actuales
                    ...datosNuevos       // Sobrescribe 'id_agente' y 'fecha_modificacion'
                };

                console.log(`[DataService] Cliente ${id_cliente} actualizado con éxito en memoria.`);

                try {
                    // 4. Persistir los datos de forma permanente (tal como haces en deleteClient)
                    if (typeof DtMg !== 'undefined' && DtMg.saveDataToLocalStorage) {
                        DtMg.saveDataToLocalStorage();
                        console.log("[DataService] Cambios guardados en LocalStorage.");
                    }
                } catch (storageError) {
                    console.error("[DataService] Advertencia al persistir en LocalStorage:", storageError);
                }

                // 5. Retornar true indicando que la operación fue un éxito
                return true;
            },

            // --- AGENTES (NUEVO - ACTUALIZACIÓN) ---
            // scripts.js (Dentro de const DataService)

            async getAgentes() { // ⭐️ CRÍTICO: Ahora es async ⭐️
                // Simulación de latencia para mantener consistencia con otras funciones
                await new Promise(resolve => setTimeout(resolve, 50)); 
                
                // Retorna todos los agentes de la base de datos local
                return Object.values(localDatabase.agentes);
            },

            // 1. Método para Guardar/Actualizar Agente
            async saveAgente(agente) {
                await new Promise(resolve => setTimeout(resolve, 50));
                // Guardamos directamente en la base de datos local usando el ID como clave
                localDatabase.agentes[agente.id_agente] = agente;
                return agente;
            },
            // 2. Método para Eliminar Agente
            async deleteAgent(id_agente) {
                await new Promise(resolve => setTimeout(resolve, 50));
                if (localDatabase.agentes[id_agente]) {
                    delete localDatabase.agentes[id_agente];
                    return true;
                }
                return false;
            },
            // 3. Método auxiliar para obtener por ID
            async getAgenteById(id) {
                await new Promise(resolve => setTimeout(resolve, 10));
                return localDatabase.agentes[id];
            },

            async getGroupByAgentId(id) {
                await new Promise(resolve => setTimeout(resolve, 10));
                return localDatabase.agentes[id]?.grupo;
            },
            
            // 4. Metodo auxiliar para obtener el grupo del agente.
            async getUniqueAgentGroups() {
                // Asumiendo que localDatabase.agentes está cargado
                const agentes = localDatabase.agentes; 
                
                // Obtenemos los objetos de agente
                const agentValues = Object.values(agentes);
                
                // Mapeamos a los nombres de grupo, filtramos valores nulos y creamos un Set para obtener solo valores únicos
                const groups = agentValues.map(agent => agent.grupo).filter(group => group);
                
                // Devolvemos los grupos únicos ordenados alfabéticamente
                return Array.from(new Set(groups)).sort();
            },

            // Aseguradoras
            async getAseguradoras() {
                await new Promise(resolve => setTimeout(resolve, 50));
                return localDatabase.aseguradoras;
            },
            // Asegúrate de que NO tenga 'async'
            getAseguradoraName(id_aseguradora) {
                // 1. Obtener el objeto de aseguradora usando el ID
                const aseguradora = localDatabase.aseguradoras[id_aseguradora];
                
                // 2. Verificar que el objeto existe y que tiene la propiedad 'name'
                if (aseguradora && aseguradora.nombre) {
                    return aseguradora.nombre; // ⭐️ Esto debe devolver el Nombre (Ej: 'Seguros AXA') ⭐️
                }

                // Si por alguna razón el objeto no existe o no tiene el nombre, devolvemos el ID
                return id_aseguradora; // Esto es lo que está sucediendo ahora.
            },
            async saveAseguradora(aseguradora) {
                await new Promise(resolve => setTimeout(resolve, 50));
                localDatabase.aseguradoras[aseguradora.id_aseguradora] = aseguradora;
                return aseguradora;
            },
            async deleteAseguradora(id_aseguradora) { 
                 await new Promise(resolve => setTimeout(resolve, 50));
                 delete localDatabase.aseguradoras[id_aseguradora]; // Eliminación real de la data
                 return true;
            },
            async getAseguradoraById(id) {
                await new Promise(resolve => setTimeout(resolve, 10)); 
                // Retorna la aseguradora, o undefined si no existe
                return localDatabase.aseguradoras[id];
            },

            // --- Pólizas --- // <-- NUEVOS MÉTODOS

            async getPolizas() {
                await new Promise(resolve => setTimeout(resolve, 50)); 
                
                const user = LgDf.AuthService.getCurrentUser();
                let allPolicies = Object.values(localDatabase.polizas); 
                
                // ⭐️ CRÍTICO FIX: Cambiar 'policy.agente' por 'policy.id_agente' ⭐️
                if (user && user.role === 'AGENT' && user.agentId) { 
                    allPolicies = allPolicies.filter(policy => policy.id_agente === user.agentId); 
                }

                // Aseguramos que sea un array
                return Array.isArray(allPolicies) ? allPolicies : Object.values(allPolicies);
            },

            async getPolizaById(id) {
                // Simulación de latencia de API/DB
                await new Promise(resolve => setTimeout(resolve, 10)); 
                // Retorna la póliza, o undefined si no existe
                return localDatabase.polizas[id]; 
            },

            async savePolicy(policy) {
                // Generar nuevo ID si es una póliza nueva
                if (!policy.id_poliza) {
                    // Asumiendo una función de utilidad existente
                    policy.id_poliza = Ut.generateUniqueId('P'); 
                }
                await new Promise(resolve => setTimeout(resolve, 50));
                localDatabase.polizas[policy.id_poliza] = policy;
                return policy;
            },
            async deletePolicy(id_poliza) {
                await new Promise(resolve => setTimeout(resolve, 50));
                
                if (localDatabase.polizas[id_poliza]) {
                    // Mueve la póliza al historial (Buena práctica)
                    localDatabase.polizasHistoricas[id_poliza] = localDatabase.polizas[id_poliza];
                    delete localDatabase.polizas[id_poliza];
                    
                    // ⭐️ CORRECCIÓN CRÍTICA: Guardar la base de datos local
                    //Ut.saveDataToLocalStorage(); 
                    return true;
                }
                return false;
            },

            async getPolizasHistoricas() {
                await new Promise(resolve => setTimeout(resolve, 50)); 
                
                const user = LgDf.AuthService.getCurrentUser();
                let allPoliciesH = Object.values(localDatabase.polizasHistoricas); 
                
                // ⭐️ CRÍTICO FIX: Cambiar 'policy.agente' por 'policy.id_agente' ⭐️
                if (user && user.role === 'AGENT' && user.agentId) { 
                    allPoliciesH = allPoliciesH.filter(policyH => policyH.id_agente === user.agentId); 
                }

                // Aseguramos que sea un array
                return Array.isArray(allPoliciesH) ? allPoliciesH : Object.values(allPoliciesH);
            },

            async getPolizaHByHsh(hsh) {
                // Simulación de latencia de API/DB
                await new Promise(resolve => setTimeout(resolve, 10)); 
                // Retorna la póliza, o undefined si no existe
                return localDatabase.polizasHistoricas[hsh]; 
            },


            //-----Recibos-----------------------------

            async getRecibos() {
                await new Promise(resolve => setTimeout(resolve, 50)); 
                
                // ⭐️ CRÍTICO FIX: Inicializar la variable al inicio ⭐️
                const user = LgDf.AuthService.getCurrentUser();
                let allRecibos = Object.values(localDatabase.recibos); // Declaración correcta

                // Lógica de Filtrado
                if (user && user.role === 'AGENT' && user.agentId) {
                    allRecibos = allRecibos.filter(recibo => recibo.id_agente === user.agentId);
                }
                
                return allRecibos; // El retorno es seguro
            },
            async getRecibosById(id_recibo) {
                await new Promise(resolve => setTimeout(resolve, 10)); 
                // Retorna la aseguradora, o undefined si no existe
                return localDatabase.recibos[id_recibo];
            },

            async saveRecibo(recibo) {
                if (!recibo.id_recibo) {
                    recibo.id_recibo = Ut.generateUniqueId('R');
                }
                await new Promise(resolve => setTimeout(resolve, 50));
                
                // 💡 Guardamos por ID único para consistencia con getRecibosById
                localDatabase.recibos[recibo.id_recibo] = recibo; 
                
                // También guardamos la persistencia
                localStorage.setItem('gestorCarteraData', JSON.stringify(localDatabase));
                return recibo;
            },//--------Esta funcion fue reajustada------------------------

            // Función para obtener recibos de una póliza específica
            async getRecibosByPolicyId(policyId) {
                // Obtenemos todos los recibos (ya filtrados por agente si aplica)
                const allRecibos = await DataService.getRecibos();
                
                // Filtramos los que pertenecen a la póliza actual
                return allRecibos.filter(recibo => recibo.id_poliza === policyId);
            },

            // ------------------------Ramos----------------------------------
            // Ramos (se mantiene la lista como tal para simplificar)
            async getRamos() {
                await new Promise(resolve => setTimeout(resolve, 50));
                // Devuelve el objeto persistente
                return localDatabase.ramos || {}; 
            },
            async saveRamo(ramo) {
                await new Promise(resolve => setTimeout(resolve, 50));
                // Asume que el ID ya está en el objeto ramo
                localDatabase.ramos[ramo.id] = ramo;
                return ramo;
            },
            async deleteRamo(id_ramo) { 
                await new Promise(resolve => setTimeout(resolve, 50));
                delete localDatabase.ramos[id_ramo]; 
                return true;
            },

            async getRamoName(id_ramo) {
                if (!id_ramo) return "Otros";
                
                // Accedemos al objeto global que mencionaste
                const ramo = window.data.ramos[id_ramo];
                
                // Si el ramo existe y tiene nombre, lo devuelve. 
                // Si no (fallback), devuelve el ID en mayúsculas.
                return (ramo && ramo.nombre) ? ramo.nombre : id_ramo;
            },


            async loadAllData(data) {
                await new Promise(resolve => setTimeout(resolve, 50));
                
                // ⭐️ DATOS BASE ⭐️
                localDatabase.clientes = data.clientes || {};
                localDatabase.aseguradoras = data.aseguradoras || {};
                localDatabase.polizas = data.polizas || {};
                localDatabase.polizasHistoricas = data.polizasHistoricas || {};

                // ⭐️ DATOS DE PRESUPUESTO Y SEGMENTOS (¡NUEVOS!) ⭐️
                localDatabase.presupuestos = data.presupuestos || {};
                localDatabase.presupuestosCerrados = data.presupuestosCerrados || {};
                localDatabase.stagedSegments = data.stagedSegments || {};

                // ⭐️ DATOS ADICIONALES PARA CARGAR ⭐️
                localDatabase.agentes=data.agentes || {};
                localDatabase.paidCommissions=data.paidCommissions || {};
                localDatabase.recibos = data.recibos || {};
                localDatabase.users=data.users|| {};

                // Manejo de ramos (Mantenemos la lógica de migración)
                if (data.ramos && Array.isArray(data.ramos)) {
                    const newRamosObject = {};
                    data.ramos.forEach(ramoName => {
                        const ramoId = ramoName.toUpperCase().replace(/\s/g, '-').replace(/\./g, '');
                        newRamosObject[ramoId] = { id: ramoId, nombre: ramoName };
                    });
                    localDatabase.ramos = newRamosObject;
                } else {
                    localDatabase.ramos = data.ramos || {}; 
                }
                
                // Si la variable global 'ramos' existe, la actualizamos
                if (typeof ramos !== 'undefined') {
                    ramos = Object.values(localDatabase.ramos).map(r => r.nombre);
                }

                return true;
            },

            // Ajuste en exportAllData para mantener la compatibilidad del archivo JSON
            
            async exportAllData() {
                // Obtener solo los nombres de los ramos para el archivo de exportación (compatibilidad)
                const exportedRamos = Object.values(localDatabase.ramos || {}).map(r => r.nombre);

                return {
                    clientes: localDatabase.clientes,
                    aseguradoras: localDatabase.aseguradoras,
                    polizas: localDatabase.polizas,
                    polizasHistoricas: localDatabase.polizasHistoricas,
                    ramos: exportedRamos, // Array de nombres
                    
                    // ⭐️ DATOS DE PRESUPUESTO Y SEGMENTOS (¡NUEVOS!) ⭐️
                    presupuestos: localDatabase.presupuestos,
                    presupuestosCerrados: localDatabase.presupuestosCerrados,
                    stagedSegments: localDatabase.stagedSegments,

                    // ⭐️ DATOS ADICIONALES PARA CARGAR ⭐️
                    agentes:localDatabase.agentes,
                    paidCommissions:localDatabase.paidCommissions,
                    recibos:localDatabase.recibos,
                    users:localDatabase.users                    
                    
                    // Nota: localDatabase.users se excluye por seguridad, ya que es información sensible.
                };
            },


            //------------------GRAFICOS--------------------------------------------
            /**
             * Calcula la suma de la prima de recibos 'Pagado' agrupada por Ramo.
             * @param {Array<Object>} polizas - Lista de pólizas filtradas a analizar.
             * @returns {Object} Un objeto con las etiquetas (Ramos) y los datos (Suma de Primas Pagadas).
             */
            async calculatePrimaByRamo(polizas) {
                const primaByRamo = {}; // Declaración correcta

                for (const poliza of polizas) {
                    // Solo incluimos si el recibo está marcado como 'Pagado'
                    if (poliza.recibo_estatus === 'Pagado') {
                        const ramo = poliza.ramo || 'Sin Ramo'; 
                        const amount = parseFloat(poliza.recibo_monto || poliza.prima || 0);

                        if (primaByRamo[ramo]) {
                            primaByRamo[ramo] += amount;
                        } else {
                            // CORRECCIÓN: Ahora usa primaByRamo
                            primaByRamo[ramo] = amount; 
                        }
                    }
                }

                const labels = Object.keys(primaByRamo);
                const data = Object.values(primaByRamo);

                return { labels, data };
            },

            /**
             * Calcula la suma de la prima de recibos 'Pagado' agrupada por Aseguradora.
             * @param {Array<Object>} polizas - Lista de pólizas filtradas a analizar.
             * @returns {Object} Un objeto con las etiquetas (Aseguradoras) y los datos (Suma de Primas Pagadas).
             */
            // scripts.js (Dentro de const DataService = { ... )
            /**
             * Calcula la suma de la prima de recibos 'Pagado' agrupada por Aseguradora,
             * usando el ID para buscar el Nombre.
             */
            async calculatePrimaByAseguradora(polizas) {
                // ⚠️ Depuración: Asegúrate de que localDatabase.aseguradoras tenga contenido.
                // console.log("Aseguradoras Cargadas:", Object.keys(localDatabase.aseguradoras));

                const primaByAseguradora = {};
                
                for (const poliza of polizas) {
                    
                    if (poliza.recibo_estatus === 'Pagado') {
                        
                        // 1. Obtener el ID de la póliza y limpiarlo (elimina espacios)
                        const aseguradoraId = poliza.id_aseguradora; 

                        let aseguradoraName = 'Aseguradora Desconocida';

                        if (aseguradoraId) {
                            // 2. Buscar en la tabla de lookup
                            const aseguradoraData = localDatabase.aseguradoras[aseguradoraId]; 
                            // 3. Asignar nombre si se encontró
                            if (aseguradoraData && aseguradoraData.nombre) {
                                aseguradoraName = aseguradoraData.nombre;
                            }
                        }
                        
                        // 🌟 LÍNEA CLAVE DE DEPURACIÓN 🌟
                        // Revisa la consola (F12) del navegador con esto.
                        const amount = parseFloat(poliza.recibo_monto || poliza.prima || 0);

                        // 4. Acumulación (Grouping)
                        if (primaByAseguradora[aseguradoraName]) {
                            primaByAseguradora[aseguradoraName] += amount;
                        } else {
                            primaByAseguradora[aseguradoraName] = amount;
                        }
                    }
                }

                const labels = Object.keys(primaByAseguradora);
                const data = Object.values(primaByAseguradora);

                return { labels, data };
            },

            // scripts.js (Dentro de const DataService = { ... )

            /**
             * Calcula la suma de la comisión de recibos 'Pagado' agrupada por Ramo.
             */
            async calculateComisionByRamo(polizas) {
                const comisionByRamo = {};

                for (const poliza of polizas) {
                    if (poliza.recibo_estatus === 'Pagado') {
                        // Asumimos que el Ramo está directamente en poliza.ramo
                        const ramo = poliza.ramo || 'Sin Ramo'; 
                        const commission = parseFloat((poliza.recibo_monto * poliza.comision_pct / 100 )|| 0); 

                        if (comisionByRamo[ramo]) {
                            comisionByRamo[ramo] += commission;
                        } else {
                            comisionByRamo[ramo] = commission;
                        }
                    }
                }

                const labels = Object.keys(comisionByRamo);
                const data = Object.values(comisionByRamo);

                return { labels, data };
            },

            // scripts.js (Dentro de const DataService = { ... )

            /**
             * Calcula la suma de la comisión de recibos 'Pagado' agrupada por Aseguradora,
             * usando el ID (poliza.aseguradora) para buscar el Nombre en localDatabase.aseguradoras.
             * @param {Array<Object>} polizas - Lista de pólizas filtradas a analizar.
             * @returns {Object} Un objeto con las etiquetas (Aseguradoras) y los datos (Suma de Comisiones Pagadas).
             */
            async calculateComisionByAseguradora(polizas) {
                const comisionByAseguradora = {};

                for (const poliza of polizas) {
                    if (poliza.recibo_estatus === 'Pagado') {
                        
                        // 1. Obtener el ID de la póliza y limpiarlo
                        const aseguradoraId = poliza.id_aseguradora; 
                        let aseguradoraName = 'Aseguradora Desconocida';

                        if (aseguradoraId) {
                            // 2. Buscar en la tabla de lookup
                            const aseguradoraData = localDatabase.aseguradoras[aseguradoraId]; 
                            
                            // 3. Asignar nombre si se encontró
                            if (aseguradoraData && aseguradoraData.nombre) {
                                aseguradoraName = aseguradoraData.nombre;
                            }
                        }

                        const commission = parseFloat((poliza.recibo_monto * poliza.comision_pct / 100 )|| 0);

                        // 4. Acumulación (Grouping)
                        if (comisionByAseguradora[aseguradoraName]) {
                            comisionByAseguradora[aseguradoraName] += commission;
                        } else {
                            comisionByAseguradora[aseguradoraName] = commission;
                        }
                    }
                }

                const labels = Object.keys(comisionByAseguradora);
                const data = Object.values(comisionByAseguradora);

                return { labels, data };
            },

            /**
             * Calcula la suma de la prima de recibos 'Pagado' agrupada por Año (de la fecha de pago).
             * @param {Array<Object>} polizas - Lista de pólizas filtradas a analizar.
             * @returns {Object} Un objeto con las etiquetas (Años) y los datos (Suma de Primas Pagadas).
             */
            async calculatePrimaByAnual(polizas) {
                const primaByYear = {};

                for (const poliza of polizas) {
                    if (poliza.recibo_estatus === 'Pagado' && poliza.fecha_estatus_recibo) {
                        
                        // ⭐️ CLAVE: Extraer el año de la fecha de pago del recibo
                        const fechaPago = new Date(poliza.fecha_estatus_recibo);
                        const year = fechaPago.getFullYear();
                        
                        const amount = parseFloat(poliza.recibo_monto || poliza.prima || 0);

                        if (!isNaN(year) && year > 1900) { // Validación de año
                            if (primaByYear[year]) {
                                primaByYear[year] += amount;
                            } else {
                                primaByYear[year] = amount;
                            }
                        }
                    }
                }

                // Ordenar los datos por año (clave numérica)
                const sortedYears = Object.keys(primaByYear).sort();
                const labels = sortedYears;
                const data = sortedYears.map(year => primaByYear[year]);

                return { labels, data };
            },

            // scripts.js (Dentro de const DataService = { ... )

            /**
             * Calcula la suma de la prima de recibos 'Pagado' agrupada por el Status de la Póliza.
             */
            async calculatePrimaByStatusPoliza(polizas) {
                const primaByStatus = {};

                for (const poliza of polizas) {
                    // Solo consideramos los recibos que ya están Pagados
                    if (poliza.recibo_estatus === 'Pagado') { 
                        // ⭐️ CLAVE: Usamos el campo de estatus de la PÓLIZA ⭐️
                        const status = poliza.estatus || 'Sin Status'; 
                        const amount = parseFloat(poliza.recibo_monto || poliza.prima || 0);

                        if (primaByStatus[status]) {
                            primaByStatus[status] += amount;
                        } else {
                            primaByStatus[status] = amount;
                        }
                    }
                }

                const labels = Object.keys(primaByStatus);
                const data = Object.values(primaByStatus);

                return { labels, data };
            }, // <-- No olvides la coma si hay más funciones después

            /**
             * Calcula la suma de la prima agrupada por Estatus del Recibo (Pagado, Pendiente, Anulado).
             * Esta función no filtra por 'Pagado', su objetivo es mostrar la distribución de TODOS los estatus
             * en los datos que llegan.
             * * @param {Array<Object>} polizas - Lista de pólizas (o recibos) filtradas a analizar.
             * @returns {Object} Un objeto con las etiquetas (Estatus) y los datos (Suma de Primas).
             */
            async calculatePrimaByEstatusRcb(polizas) {
                const primaByEstatus = {};

                for (const poliza of polizas) {
                    // ⭐️ CLAVE: Agrupamos por el estatus del recibo, cualquiera que sea. ⭐️
                    const estatus = poliza.recibo_estatus || 'Sin Estatus'; 
                    
                    // Usamos el monto de la prima o del recibo.
                    const amount = parseFloat(poliza.recibo_monto || poliza.prima || 0);

                    if (primaByEstatus[estatus]) {
                        primaByEstatus[estatus] += amount;
                    } else {
                        primaByEstatus[estatus] = amount;
                    }
                }

                const labels = Object.keys(primaByEstatus);
                const data = Object.values(primaByEstatus);

                return { labels, data };
            },            

            // scripts.js (Dentro de const DataService = { ... )

            /**
             * Calcula la suma de la prima de recibos 'Pagado' agrupada por Tipo de Póliza (anual, mensual, etc.).
             * @param {Array<Object>} polizas - Lista de pólizas filtradas a analizar.
             * @returns {Object} Un objeto con las etiquetas (Tipos) y los datos (Suma de Primas Pagadas).
             */
            async calculatePrimaByTipoPoliza(polizas) {
                const primaByTipo = {};

                for (const poliza of polizas) {
                    if (poliza.recibo_estatus === 'Pagado') {
                        // ⭐️ CLAVE: Usamos el campo de tipo_poliza ⭐️
                        const tipo = poliza.tipo_poliza || 'Tipo Desconocido'; 
                        const amount = parseFloat(poliza.recibo_monto || poliza.prima || 0);

                        if (primaByTipo[tipo]) {
                            primaByTipo[tipo] += amount;
                        } else {
                            primaByTipo[tipo] = amount;
                        }
                    }
                }

                const labels = Object.keys(primaByTipo);
                const data = Object.values(primaByTipo);

                return { labels, data };
            }, // <-- No olvides la coma si hay más funciones

            //---------------------Seccion de Presupuesto ----------------------------------------------

            // ... dentro de const DataService = { ... }
              
            async calculateBudgetExecution(allReciepts, allBudgets, filters) {
                //console.log("Calculando Ejecución de Presupuesto con allPolicies:", allPolicies);
                //console.log("Numero que viene de allPolicies:", Object.keys(allPolicies).length);
                //console.log("Calculando Ejecución de Presupuesto con allBudgets:", allBudgets);
                //console.log("Numero que viene de allBudgets:", Object.keys(allBudgets).length);
                //console.log("Calculando Ejecución de Presupuesto con filtros:", filters);
                //console.log("Numero que viene de filters:", Object.keys(filters).length);
                console.log("All Budgets:", allBudgets);
                const RecibosArray = Object.values(allReciepts);
                // ⭐️ Definir las llaves de meses para ordenar el array ⭐️
                const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
                
                // 1. Filtrar las Pólizas (Ejecución Real / Prima Cobrada)
                const filteredExecution = RecibosArray.filter(recibos=> {
                    const reciboDate = recibos.fecha_estatus_recibo;
                    if (!reciboDate) return false; 
                    const policyYear = new Date(reciboDate).getFullYear().toString();
                    if (policyYear !== filters.year) return false;
                    if (recibos.recibo_estatus !== 'Pagado') return false; 
                    if (filters.type !== 'Todos' && recibos.tipo_poliza !== filters.type) return false;
                    if (filters.ramo !== 'Todos' && recibos.ramo !== filters.ramo) return false;
                    if (filters.insurer !== 'Todos' && recibos.id_aseguradora !== filters.insurer) return false;
                    if (filters.agent !== 'Todos' && recibos.id_agente !== filters.agent) return false;
                    if (filters.group !== 'Todos' && window.data.agentes[recibos.id_agente].grupo!== filters.group) return false;
                    return true;
                });
                console.log("Recibos después de filtrar para Ejecución:", filteredExecution);

                // 2. Filtrar Presupuestos (Meta)
                const budgetArray = Object.values(allBudgets);
                const filteredBudget = budgetArray.filter(budget => {
                    if (budget.year !== filters.year) return false;
                    console.log("Presupuesto año:", budget.year, "Filtro año:", filters.year);
                    if (filters.agent !== 'Todos' && budget.agent !== filters.agent) return false;
                    if (filters.group !== 'Todos' && budget.grupo !== filters.group) return false;
                    if (filters.insurer !== 'Todos' && budget.insurer !== filters.insurer) return false;
                    if (filters.ramo !== 'Todos' && budget.ramo !== filters.ramo) return false;
                    if (filters.type !== 'Todos' && budget.type !== filters.type) return false;
                    return true;
                });
                console.log("Cantidad Presupuestos después de filtrar:", filteredBudget.length);

                // 3a. Calcular Totales Reales (KPIs y Gráfico)
                let totalEjecutado = 0;
                let totalComisionRecibida = 0; // 🚀 Comisión Real del Broker
                let totalComisionAgentes = 0;   // 🚀 Comisión Real Fuerza de Ventas
                let executionByMonth = new Array(12).fill(0);
                let totalPolizasCobradas = filteredExecution.length;

                filteredExecution.forEach(recibos => {
                    const montoCobrado = recibos.recibo_monto || 0; 
                    totalEjecutado += montoCobrado; 

                    // 🚀 CÁLCULO EN CASCADA DE COMISIONES EN BASE A LOS RECIBOS FILTRADOS
                    const comisionRecibida = (recibos.recibo_monto * (recibos.comision_pct / 100)) || 0;
                    const comisionAgente = parseFloat(recibos.agent_paidmentcomision) || 0;

                    totalComisionRecibida += comisionRecibida;
                    totalComisionAgentes += comisionAgente;

                    const monthIndex = new Date(recibos.fecha_estatus_recibo).getMonth();
                    executionByMonth[monthIndex] += montoCobrado;
                });

                // 3b. Calcular Totales Presupuestados (Metas)
                let totalPresupuesto = 0;
                let totalPresupuestoComisionRecibida = 0; // 🚀 NUEVO: Acumulador Meta Broker
                let totalPresupuestoComisionAgentes = 0;   // 🚀 NUEVO: Acumulador Meta Agentes
                let budgetByMonth = new Array(12).fill(0);

                filteredBudget.forEach(budget => {
                    // Acumular objetivos mensuales para el gráfico
                    MONTH_KEYS.forEach((monthKey, index) => {
                        budgetByMonth[index] += budget.monthlyTargets[monthKey] || 0;
                        totalPresupuesto += budget.monthlyTargets[monthKey] || 0;
                    });

                    // 🚀 NUEVO: Sumar las estimaciones de comisiones convirtiendo de forma segura a números
                    totalPresupuestoComisionRecibida += Number(budget.targetComRecv || 0);
                    totalPresupuestoComisionAgentes += Number(budget.targetComAgnt || 0);
                });
                console.log("Total Presupuesto Calculado:", totalPresupuesto);

                // Calcular porcentaje de ejecución de primas
                const porcentajeEjecucion = totalPresupuesto > 0 
                    ? ((totalEjecutado / totalPresupuesto) * 100).toFixed(2)
                    : (totalEjecutado > 0 ? 100.00 : 0.00).toFixed(2);

                // 4. Devolver la estructura de datos extendida e integrada
                const executionData = {
                    kpis: {
                        totalPresupuesto: totalPresupuesto,
                        totalEjecutado: totalEjecutado,
                        porcentajeEjecucion: parseFloat(porcentajeEjecucion),
                        totalPolizasCobradas: totalPolizasCobradas,
                        totalComisionRecibida: totalComisionRecibida, 
                        totalComisionAgentes: totalComisionAgentes,
                        // 🚀 Inyecciones finales para alimentar los nuevos campos del render
                        totalPresupuestoComisionRecibida: totalPresupuestoComisionRecibida,
                        totalPresupuestoComisionAgentes: totalPresupuestoComisionAgentes
                    },
                    executionByMonth: executionByMonth,
                    budgetByMonth: budgetByMonth
                };

                return executionData;
            },

            // --- Presupuestos (Metas) --- // 

            async getPresupuestos() {
                await new Promise(resolve => setTimeout(resolve, 50));
                const user = LgDf.AuthService.getCurrentUser();
                let allBudgets = Object.values(localDatabase.presupuestos);
                
                // ⭐️ FIX CRÍTICO A: Filtra presupuestos por ID de Agente ⭐️
                if (user && user.role === 'AGENT' && user.agentId) { 
                    allBudgets = allBudgets.filter(budget => budget.id_agente === user.agentId);
                }
                
                return allBudgets;
            },

            //-----------------------Crear Nuevo Presupuesto------------------
            // ⭐️ FUNCIONES DE STAGING (Creación de Segmentos) ⭐️

            async saveStagedSegment(segment) {
                await new Promise(resolve => setTimeout(resolve, 50)); 
                localDatabase.stagedSegments[segment.id] = segment;
                //Ut.saveDataToLocalStorage();
            },

            async getStagedSegments() {
                await new Promise(resolve => setTimeout(resolve, 50)); 
                return localDatabase.stagedSegments;
            },

            async getStagedSegmentById(segmentId) {
                await new Promise(resolve => setTimeout(resolve, 50)); 
                return localDatabase.stagedSegments[segmentId] || null;
            },

            async deleteStagedSegment(segmentId) {
                await new Promise(resolve => setTimeout(resolve, 50));
                delete localDatabase.stagedSegments[segmentId];
                //Ut.saveDataToLocalStorage();
            },            


            //-----------------------Manejo de Presupuesto Cerrado------------------

            // scripts.js (AÑADIR ESTA FUNCIÓN A DataService)
            async finalizeBudgetYear(year, segments) {
                
                // 1. Mover los segmentos del año a la base de historial 'presupuestosCerrados'
                // El año sirve como clave (e.g., presupuestosCerrados['2024'])
                    localDatabase.presupuestosCerrados[year] = {
                    date: new Date().toISOString(),
                    segments: segments, // Guardamos los segmentos movidos
                };
                
                // 2. Limpiar los presupuestos del año finalizado de la base oficial 'presupuestos'
                // Esto es necesario para que el presupuesto oficial 'presupuestos' solo tenga años ABIERTOS.
                Object.keys(localDatabase.presupuestos).forEach(segmentId => {
                    const segment = localDatabase.presupuestos[segmentId];
                    if (segment.year.toString() === year.toString()) {
                        delete localDatabase.presupuestos[segmentId];
                    }
                });

                // 3. Guardar los cambios en el Local Storage
                //Ut.saveDataToLocalStorage();

                return true; // Éxito en la finalización
            },

            /**
             * Obtiene todos los presupuestos que han sido FINALIZADOS y movidos al historial.
             * @returns {Promise<object>} Objeto con los presupuestos cerrados, indexados por año.
             */

            // --- SECCIÓN: PRESUPUESTOS CERRADOS ---

            async viewClosedBudgetDetail(year) {
                const closedBudgets = await DataService.getPresupuestosCerrados();
                const budget = closedBudgets[year];
                
                if (budget) {
                    console.log(`Detalle del Presupuesto ${year}:`, budget.segments);
                    Ut.showMessage('info', `Abriendo detalle del presupuesto ${year}. (Aquí podrías disparar un modal con la tabla de segmentos)`);
                    // Lógica para abrir modal de detalle aquí
                }
            },

            // Dentro de DataService en scripts.mjs
            async getPresupuestosCerrados() {
                return localDatabase.presupuestosCerrados || {};
            },

            async saveClosedBudget(year, budgetData) {
                const yKey = year.toString();
                if (!localDatabase.presupuestosCerrados) localDatabase.presupuestosCerrados = {};
                localDatabase.presupuestosCerrados[yKey] = budgetData;
                return true;
            },

            async deleteClosedBudget(year) {
                const yKey = year.toString();
                if (localDatabase.presupuestosCerrados && localDatabase.presupuestosCerrados[yKey]) {
                    delete localDatabase.presupuestosCerrados[yKey];
                    return true;
                }
                throw new Error(`No se encontró el presupuesto ${yKey}`);
            },

            // Dentro de DataService en scripts.mjs
            async moveClosedToStaging(year) {
                const yKey = year.toString();
                
                // 1. Validar existencia
                if (!localDatabase.presupuestosCerrados || !localDatabase.presupuestosCerrados[yKey]) {
                    throw new Error(`No se encontró el presupuesto del año ${yKey} en el historial.`);
                }

                const budget = localDatabase.presupuestosCerrados[yKey];
                // Extraer segmentos (maneja si es array o objeto)
                const segments = budget.segments || (Array.isArray(budget) ? budget : []);

                if (segments.length === 0) {
                    throw new Error("El presupuesto seleccionado no contiene segmentos.");
                }

                // 2. Mover cada segmento al área de edición (staging)
                segments.forEach(seg => {
                    localDatabase.stagedSegments[seg.id] = seg;
                });

                // 3. Eliminar del historial para evitar duplicados
                delete localDatabase.presupuestosCerrados[yKey];

                return true;
            },

            // En scripts.mjs dentro de DataService
            async deleteClosedBudget(year) {
                const yKey = year.toString();
                if (localDatabase.presupuestosCerrados && localDatabase.presupuestosCerrados[yKey]) {
                    delete localDatabase.presupuestosCerrados[yKey];
                    // Aquí podrías añadir una llamada a tu función de guardado en localStorage si la usas
                    // saveToLocalStorage(); 
                    return true;
                }
                throw new Error(`No se encontró el presupuesto del año ${yKey} para eliminar.`);
            },

            // --------------------Seccion de Activacion de presupuestos Cerrados-------------------

            /**
                 * Guarda el registro en el histórico oficial
                 */
            // En scripts.mjs dentro de DataService
            // En scripts.mjs dentro de DataService
            async saveNewOfficialBudget(year, newData) {
                // 1. Garantizar que el nodo exista y sea un objeto
                if (!window.data.presupuestos) window.data.presupuestos = {};

                // 2. Extraer los registros actuales (como array para poder filtrar)
                const currentBudgets = Object.values(window.data.presupuestos);
                
                // 3. Filtrar para eliminar cualquier registro previo de ESE año
                // Esto evita duplicados si el usuario activa el mismo año dos veces
                const otherYearsBudgets = currentBudgets.filter(b => b.year !== year);

                // 4. Re-indexar el objeto con los años que NO estamos tocando
                const newBudgetStore = {};
                otherYearsBudgets.forEach(b => {
                    // Usamos su propio ID como llave del objeto
                    if (b.id) newBudgetStore[b.id] = b;
                });

                // 5. Insertar los NUEVOS registros manteniendo su ID ORIGINAL
                // (Ejemplo: "2027-General-1-HCM-Individual-A-010-AGT-010")
                newData.forEach(item => {
                    if (item.id) {
                        newBudgetStore[item.id] = { 
                            ...item, 
                            activatedAt: new Date().toISOString(),
                            status: 'OFFICIAL' 
                        };
                    } else {
                        console.warn("⚠️ Registro sin ID detectado en la activación:", item);
                    }
                });

                // 6. Guardar en el estado global
                window.data.presupuestos = newBudgetStore;
                
                console.log(`✅ Presupuesto ${year} oficializado manteniendo IDs compuestos.`);
                return true;
            },

            /**
             * Limpia la tabla temporal de presupuestoCerrado
             */
            clearNewOfficialDraft: async () => {
                window.data.presupuestoCerrado = [];
                // Persistir el borrado si es necesario
                return true;
            },


            /**
             * Carga un objeto de datos completo (polizas, clientes, aseguradoras, etc.) 
             * en localDatabase y lo persiste automáticamente usando Ut.executeDataOperation.
             * @param {object} loadedData - Objeto que contiene las claves principales de la DB.
             * @returns {boolean} True si la operación fue exitosa.
             */
            async loadAllData(loadedData) {
                return Ut.executeDataOperation(async () => {
                    // 1. Validación de estructura: Asegurarse de que el archivo contiene las claves principales
                    if (!loadedData.polizas || !loadedData.clientes || !loadedData.aseguradoras) {
                        throw new Error("Estructura de archivo inválida. Faltan las claves 'polizas', 'clientes' o 'aseguradoras'.");
                    }
                    
                    // 2. Reemplazar la base de datos local con los nuevos datos
                    // Usamos Object.assign para mantener la referencia global de localDatabase.
                    Object.assign(localDatabase, loadedData);
                    
                    // Ut.executeDataOperation se encargará de llamar a Ut.saveDataToLocalStorage()
                    return true; 
                });
            },

            /**
             * Exporta una copia completa del localDatabase para propósitos de backup.
             * @returns {object} Una copia del objeto localDatabase.
             */
            async exportAllData() {
                // Retorna una copia de la base de datos. 
                // Usamos await Promise.resolve() para mantener el patrón asíncrono
                // y asegurar que se espere cualquier promesa anterior de Ut.executeDataOperation.
                return Promise.resolve(localDatabase);
            },

            // ...
            // Fin de los métodos de DataService...



        //----------------Fin de DataService------------------------------
        };


        // NOTA: Mantenemos 'window.data' como alias si aún se usa en alguna función
        // que no queremos refactorizar inmediatamente, pero lo ideal es eliminarlo.
        // Por ahora, lo dejamos apuntando a la nueva estructura para minimizar el impacto.
        window.data = localDatabase; // Temporal: para evitar errores inmediatos en funciones no actualizadas.
        

//----------------------------------------------------------------------------

        

       
        // Definición del mapeo para la tabla de certificados
        export const CERTIFICATE_COLUMN_MAP = [
            { key: 'id_certificado', label: 'ID Certificado' },
            { key: 'nombre_asegurado', label: 'Asegurado' },
            { key: 'fecha_inicio', label: 'Fecha Inicio' },
            { key: 'fecha_vencimiento', label: 'Fecha Vencimiento' },
            { key: 'monto_asegurado', label: 'Monto Asegurado', format: 'currency', align: 'right' },
            { key: 'estatus_certificado', label: 'Estatus Certf.', align: 'right' },
            { key: 'fecha_estatus', label: 'Fecha Estatus Certf', align: 'right' }
        ];

        /**
         * REGLA DE PRE-LOADING: Carga solo lo necesario para el login.
         * Usa estrictamente la clave 'users' de tu localDatabase.
         */
        async function preloadinData() {
            console.log("PRE-LOADING: Iniciando carga de credenciales...");
            try {
                const response = await fetch(DATA_FILE_PATH);
                if (!response.ok) throw new Error('No se pudo acceder al archivo de datos');
                
                const data = await response.json();
                
                // Mapeo correcto según tu estructura confirmada
                localDatabase.users = data.users || {};
                
                console.log("PRE-LOADING: Credenciales cargadas con éxito.");
            } catch (error) {
                console.error("Error en fase de Pre-loading:", error);
            }
        }

        async function loadInitialData() {
            try {
                console.log('POST-LOADING: Solicitando datos al servidor API...');
                
                // El token se obtuvo durante el login y se guarda en localStorage
                const token = localStorage.getItem('token'); 

                // Hacemos una única petición que el servidor procesará
                // El servidor identificará al agente por su Token y filtrará la data
                //const response = await fetch('/api/v1/dashboard/init-data.js', {
                //    method: 'GET',
                //    headers: {
                //        'Authorization': `Bearer ${token}`,
                //        'Content-Type': 'application/json'
                //    }
                //});
                const response = await fetch('/api/v1/dashboard/init-data.json');
                const text = await response.text(); // Leemos el archivo como texto puro primero


                if (response.status === 401) {
                    LgDf.handleLogout(); // Token expirado o inválido
                    return;
                }

                if (!response.ok) throw new Error('Error al sincronizar con el servidor');
                
                const data = JSON.parse(text);

                // Mapeo de datos recibidos (Ya vienen filtrados por el Backend)
                localDatabase.clientes = data.clientes || {};
                localDatabase.aseguradoras = data.aseguradoras || {};
                localDatabase.polizas = data.polizas || {};
                localDatabase.polizasHistoricas = data.polizasHistoricas || {};
                localDatabase.ramos = data.ramos || {};
                localDatabase.presupuestos = data.presupuestos || {};
                localDatabase.presupuestosCerrados = data.presupuestosCerrados || {};
                localDatabase.agentes = data.agentes || {};
                localDatabase.recibos = data.recibos || {};
                // No mapeamos 'users' aquí por seguridad, solo se usó en pre-loading

                console.log('POST-LOADING: Datos sincronizados exitosamente desde PostgreSQL.');
                
                // Disparar renderizado de tablas
                //renderAll(); 

            } catch (error) {
                console.error('Error crítico en la comunicación con la API:', error);
                //Ut.showMessage('danger', 'Error de conexión con el servidor central.');
            }
        }



//------------------FIN DE PRINCIPAL---------------------------




//------------------Desarrollo del la aplicacion multi Usuario



        /**
         * Función de utilidad para forzar el re-renderizado de todas las secciones principales
         * de la aplicación después de cargar nuevos datos.
         */
        export async function renderAllSections() {
            // Estas llamadas deben coincidir con tus funciones de renderizado existentes
            await Flt.renderDashboard(); 
            await Plc.renderPoliciesTable(); 
            await Rcp.renderPendingReceipts(); // La tabla de recibos pendientes

            // Si tiene otras secciones, añada aquí sus funciones de renderizado (ej. Presupuesto)
            if (typeof renderBudgetSection === 'function') {
                await renderBudgetSection();
            }
        }


        /**
         * Controla la visibilidad del layout de la aplicación (sidebar y main content).
         * @param {boolean} isAuthenticated - Si es true, muestra el layout; si es false, lo oculta.
         */
        export function toggleAppVisibility(isAuthenticated) {
            const sidebar = document.querySelector('.sidebar');
            const mainContent = document.getElementById('main-content');
            const loginScreen = document.getElementById('login-screen');

            if (isAuthenticated) {
                // Muestra el layout principal: Sidebar y Contenido
                if (sidebar) {
                    // Tu CSS usa 'display: flex' para el sidebar
                    sidebar.style.display = 'flex'; 
                }
                if (mainContent) {
                    // El contenedor principal de contenido debe ser 'flex' también para el layout general
                    mainContent.style.display = 'flex'; 
                }
                // Oculta la pantalla de login (CRÍTICO)
                if (loginScreen) {
                    loginScreen.style.display = 'none';
                }

            } else {
                // Oculta el layout principal (al inicio o al cerrar sesión)
                if (sidebar) {
                    sidebar.style.display = 'none';
                }
                if (mainContent) {
                    mainContent.style.display = 'none';
                }
                // Muestra la pantalla de login
                if (loginScreen) {
                    // Tu código usa 'justify-content: center' que requiere 'display: flex'
                    loginScreen.style.display = 'flex'; 
                }
            }
        }

//--------------------Fin de la aplicacion multiusuario---------------



        // --- Event Listeners ---

        // NEW: Function to return from policy details to policies list
        document.getElementById('back-to-policies-list-btn').addEventListener('click', () => {
            Ut.switchSection('policies-section');
            Ut.switchTab('policies-view-content', 'policies-view-tab');
            Plc.renderPoliciesTable();
        });

        //-------------Listener para manejo de actualizacion de estatus de recibos----------
        document.addEventListener('click', async (e) => {
            // 1. Manejo de Actualización de Recibos
            if (e.target && e.target.classList.contains('btn-update-receipt-status')) {
                const policyId = e.target.getAttribute('data-policy-id');
                const selectElement = document.getElementById(`new-status-${policyId}`);
                
                if (selectElement) {
                    const newStatus = selectElement.value;
                    console.log(`Boton pulsado: Actualizando póliza ${policyId} a ${newStatus}`);
                    
                    // Llamamos a la función importada como Rcp
                    if (Rcp && typeof Rcp.handleUpdateReceiptStatus === 'function') {
                        await Rcp.handleUpdateReceiptStatus(policyId, newStatus);
                        console.log("Refrescando tablas...");
                                    
                        if (Plc && typeof Plc.showPolicyDetails === 'function') {
                            Plc.showPolicyDetails(policyId);
                        }

                        // Refresca la tabla de pólizas (Vista General)
                        if (Plc && typeof Plc.renderPoliciesTable === 'function') {
                            Plc.renderPoliciesTable(); 
                        }

                        // Refresca la tabla de recibos/cobranza (Vista Específica)
                        if (Rcp && typeof Rcp.renderReceiptsTable === 'function') {
                            Rcp.renderReceiptsTable();
                        }
                        
                    } else {
                        console.error("No se pudo acceder a Rcp.handleUpdateReceiptStatus");
                    }
                }
            }
        });

        // Toggle collective policy info
        // Listener para mostrar/ocultar carga de CSV según el tipo de póliza
        // scripts.mjs - Al final del archivo
        document.addEventListener('change', (e) => {
            if (e.target && e.target.id === 'policy-type') {
                const isCollective = e.target.value === 'Colectiva';
                console.log("📢 EVENTO GLOBAL DETECTADO - Tipo:", e.target.value);

                const collectiveSection = document.getElementById('collective-policy-info');
                const individualCertGroup = document.getElementById('individual-cert-id')?.closest('.form-group');

                if (collectiveSection) {
                    // Forzamos el cambio con !important vía JS
                    if (isCollective) {
                        collectiveSection.style.setProperty('display', 'block', 'important');
                    } else {
                        collectiveSection.style.setProperty('display', 'none', 'important');
                    }
                }

                if (individualCertGroup) {
                    individualCertGroup.style.display = isCollective ? 'none' : 'block';
                }
            }
        });

        //--------------------Listener Principal Unificado-----------------
        //-----------------------------------------------------------------
        document.addEventListener('DOMContentLoaded', async() => {
                    
            // -----------------------------------------------------------
            // ⭐️ INICIALIZACIÓN Y CARGA DE DATOS (EJECUCIÓN INICIAL) ⭐️
            // -----------------------------------------------------------
            
            // Inicialización principal y carga de datos
            await initApp(); // Llama a la función de Inicialización/Carga de Datos

            // -----------------------------------------------------------
            // ⭐️ EVENT LISTENERS PRINCIPAL (ESCUCHADORES DE EVENTOS) ⭐️
            // -----------------------------------------------------------

            // Escuchadores para los filtros del dashboard principal
            document.getElementById('filter-ramo')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-insurer')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-client')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-type')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-status')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-year')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-agent')?.addEventListener('change', Flt.applyFilters);
            document.getElementById('filter-dashboard-group')?.addEventListener('change', Flt.applyFilters);

            document.getElementById('pdf-report-btn')?.addEventListener('click', () => {
                Ut.generateDashboardPdf();
            });
            
            // ✅ NUEVOS: Escuchadores para los filtros del dashboard de presupuesto
            // Estos llaman a refreshBudgetDashboard cada vez que cambian para recalcular/redibujar
            document.getElementById('budget-filter-year')?.addEventListener('change', FltBg.refreshBudgetDashboard);
            document.getElementById('budget-filter-ramo')?.addEventListener('change', FltBg.refreshBudgetDashboard);
            document.getElementById('budget-filter-type')?.addEventListener('change', FltBg.refreshBudgetDashboard);
            document.getElementById('budget-filter-insurer')?.addEventListener('change', FltBg.refreshBudgetDashboard);
            document.getElementById('budget-filter-agent')?.addEventListener('change', FltBg.refreshBudgetDashboard);
            document.getElementById('budget-filter-agrupacion')?.addEventListener('change', FltBg.refreshBudgetDashboard);


            // scripts.js (Insertar este código dentro de DOMContentLoaded, junto a otros filtros)

            // ... (después de los filtros del dashboard principal)

            // -------------------------------------------------------------
            // ⭐️ NUEVO LISTENER: FILTRO DE ALERTAS DE RENOVACIÓN (policy-filter) ⭐️
            // -------------------------------------------------------------

            // 1. Definimos los IDs de todos los filtros que deben disparar el renderizado
            const filterIds = [
                'policy-filter', 
                'admin-filter-agente', 
                'admin-filter-aseguradora', 
                'admin-filter-grupo'
            ];

            // 2. Aplicamos el listener a cada uno de ellos
            filterIds.forEach(id => {
                document.getElementById(id)?.addEventListener('change', async () => {
                    // Obtenemos siempre el valor actual del filtro de tiempo
                    const timeFilterValue = document.getElementById('policy-filter')?.value || 'all';

                    console.log(`Manual Trigger: Filtrando por ${id}`);

                    if (typeof Plc.renderUpcomingRenewals === 'function') {
                        // Llamamos a la función. 
                        // Ella internamente leerá los valores de los otros 3 selectores de admin.
                        await Plc.renderUpcomingRenewals(timeFilterValue); 
                    }
                });
            });


            // ... (antes del bloque de Listeners para los botones del menú lateral)


            // Escuchadores para los botones del menú lateral (Navigation)
            const navButtons = document.querySelectorAll('.sidebar button');
            navButtons.forEach(button => {
                button.addEventListener('click', async() => {
                    // ... (el mapeo de secciones) ...
                    const sectionMap = {
                        'nav-dashboard': 'dashboard-section',
                        'nav-clients': 'clients-section',
                        'nav-insurers': 'insurers-section',
                        'nav-policies':'policies-management-section',
                        'nav-vencimiento': 'policies-management-section',
                        'nav-budget': 'budget-dashboard-section', //Budget Dashboard
                        'nav-createbudget':'general-annual-budget-creating',
                        'nav-agent-management':'agent-magement-section',
                        'nav-reciepts-section':'reciepts-management-section',
                        'nav-resources':'recursos-varios-section'
                    };

                    const sectionId = sectionMap[button.id];

                    if (sectionId) {
                        Ut.switchSection(sectionId);

                        // Renderizado condicional al cambiar de sección
                        if (sectionId === 'clients-section') {
                            await Clt.renderClientsTable(); 
                        } else if (sectionId === 'insurers-section') {
                            await Crs.renderInsurersTab();
                        } else if (sectionId === 'general-annual-budget-creating') {
                            console.log("📍 Sidebar: Entrando a Sección Maestra de Presupuesto");
                            // Mostramos el contenedor maestro (lo que hicimos antes)
                            Bdgt.bsg_resetTotalSeccionPresupuesto();
                            const masterDiv = document.getElementById('general-annual-budget-creating');
                            if (masterDiv) masterDiv.style.display = 'block';

                            // 1. Aseguramos que inicie en el Lobby
                            Bdgt.backToLobby(); 
                            
                            // 2. IMPORTANTE: Conectamos los clics de las tarjetas
                            //Bdgt.setupBudgetFlow();
                            Bdgt.setupBudgetStrategyEventListeners();

                        } else if (sectionId === 'agent-magement-section') {
                            //console.log("estamos entrando en agentes");
                            Agt.populateAgentPendingStatementFilters();
                            Agt.populateAgentStatementFilters();
                        }
                    }
                });
            });

            // Función de retorno general al dashborad
            document.querySelectorAll('.back-to-dashboard-btn').forEach(button => {
                button.addEventListener('click', () => {
                    Ut.switchSection('dashboard-section');
                });
            });

            // Escuchadores para los formularios
            document.getElementById('add-client-form')?.addEventListener('submit', Clt.handleAddClient);
            document.getElementById('add-agent-form')?.addEventListener('submit', Agt.handleAddAgent);
            document.getElementById('add-insurer-form')?.addEventListener('submit', Crs.handleAddInsurer);
            const policyForm = document.getElementById('add-policy-form');
            if (policyForm) {
                // 🚩 IMPORTANTE: Clonamos el nodo o eliminamos listeners previos para evitar el duplicado que ves en consola
                const newForm = policyForm.cloneNode(true);
                policyForm.parentNode.replaceChild(newForm, policyForm);

                // Asignamos el listener al nuevo nodo limpio
                newForm.addEventListener('submit', async (event) => {
                    event.preventDefault(); // Detiene la recarga de página
                    console.log("Boton 'Añadir Póliza' activado. Procesando envío...");
                    await Plc.handlePolicyFormSubmit(event);
                });
            }

            
            // Listeners para las pestañas de Carriers (Aseguradoras)
            // En scripts.mjs (dentro del listener de clics de tablas)
            document.getElementById('insurers-table-body')?.addEventListener('click', (event) => {
                
                // 1. ELIMINAR ASEGURADORA
                const deleteBtn = event.target.closest('.delete-insurer-btn');
                if (deleteBtn) {
                    // Simulamos el fakeEvent para mantener compatibilidad con tu función actual
                    Crs.handleDeleteInsurer({ currentTarget: deleteBtn });
                    return;
                }

                // 2. EDITAR ASEGURADORA
                const editBtn = event.target.closest('.edit-insurer-btn');
                if (editBtn) {
                    const insurerId = editBtn.dataset.id;
                    if (insurerId && typeof Crs.handleEditInsurer === 'function') {
                        Crs.handleEditInsurer({ currentTarget: editBtn });
                    }
                }
            });


            // Listeners para las pestañas de Clientes
            document.getElementById('clients-add-tab')?.addEventListener('click', async () => {
                Ut.switchTab('clients-add-content', 'clients-add-tab');
                document.getElementById('add-client-form').style.display = 'block'; // Aseguramos que el formulario se muestre
                
                // ⭐️ NUEVA LÍNEA: Inicializa y filtra la lista de agentes según el perfil del usuario
                if (Clt.populateAgentSelectForClient) {
                    await Clt.populateAgentSelectForClient();
                }
            });
            document.getElementById('clients-view-tab')?.addEventListener('click', async () => {
                Ut.switchTab('clients-view-content', 'clients-view-tab');
                await Clt.renderClientsTable(); 
            });
            document.getElementById('clients-AgtChg-tab')?.addEventListener('click', async () => {
                Ut.switchTab('clients-AgtChg-content', 'clients-AgtChg-tab');
                document.getElementById('client-AgtChg-form').style.display = 'block'; // Aseguramos que el formulario se muestre
            });



            document.getElementById('client-AgtChg-form').addEventListener('submit', async (e) => {
                e.preventDefault();

                const termino = document.getElementById('client-AgtChg-search').value;
                const contenedorResultados = document.getElementById('client-AgtChg-search-results');
                
                if (!termino.trim()) return; 

                // Visualización del Spinner Profesional
                contenedorResultados.innerHTML = `
                    <div class="spinner-container">
                        <div class="loading-spinner"></div>
                        <span class="spinner-text">Consultando cartera de clientes...</span>
                    </div>
                `;

                const resultados = await Clt.searchClientsForAgentChange(termino);

                if (!resultados || resultados.length === 0) {
                    contenedorResultados.innerHTML = '<p class="text-muted">No se encontraron clientes.</p>';
                    return;
                }

                // ⚡️ INVOCACIÓN DEL MOTOR GENÉRICO ÚNICO
                Ut.renderizarListaSegmentada({
                    contenedor: contenedorResultados,
                    datos: resultados,
                    cabeceras: ['Código/ID', 'Nombre del cliente', 'Acciones'],
                    
                    // 1. Cómo se dibuja la fila en este buscador específico
                    renderFila: (client) => `
                        <td>${client.id_cliente}</td>
                        <td><strong>${client.nombre}</strong></td>
                        <td>
                            <button type="button" class="btn-accion btn-modificar" data-id="${client.id_cliente}">✏️ Modificar</button>
                        </td>
                    `,
                    
                    // 2. Qué listeners activar en este buscador específico
                    alAsignarListeners: (filasInyectadas) => {
                        filasInyectadas.forEach(fila => {
                            fila.querySelector('.btn-modificar').addEventListener('click', async (evento) => {
                                evento.preventDefault();
                                evento.stopPropagation();
                                const idCliente = evento.currentTarget.getAttribute('data-id');
                                await Clt.abrirClienteModAgente(idCliente);
                            });
                        });
                    }
                });
            });




            // Asegúrate de que el DOM esté listo antes de asignar el evento
            document.getElementById('btn-submit-AgtChg').addEventListener('click', async (e) => {
            e.preventDefault(); // Evitamos cualquier comportamiento inesperado si está dentro de un tag form

            // 1. Capturar los valores actuales del formulario de edición
            const idCliente  = document.getElementById('client-AgtChg-id').value;
            const idNuevoAgente = document.getElementById('client-AgtChg-Newagent').value;

            // 2. Validaciones defensivas previas al guardado
            if (!idCliente) {
                alert("No hay ningún cliente seleccionado.");
                return;
            }

            if (!idNuevoAgente) {
                alert("Por favor, seleccione un nuevo agente de la lista desplegable.");
                return;
            }

            // Confirmación intuitiva para el usuario
            const confirmar = confirm(`¿Está seguro de que desea reasignar el cliente ${idCliente} al agente ${idNuevoAgente}?`);
            if (!confirmar) return;

            try {
                // 3. Obtener la fecha actual en formato ISO string (AAAA-MM-DD) conforme a tus datos
                // Si tu base de datos prefiere timestamp completo, puedes usar 'new Date().toISOString()'
                const fechaActual = new Date().toISOString().split('T')[0]; 

                // 4. Preparar el objeto con las modificaciones exactas
                const datosActualizados = {
                id_agente: idNuevoAgente,
                fecha_modificacion: fechaActual
                };

                console.log(`Enviando actualización para cliente ${idCliente}:`, datosActualizados);

                // 5. Llamar a tu servicio de datos para hacer el UPDATE
                // Nota: Ajusta 'updateCliente' al método real que use tu DataService
                const exito = await DataService.updateCliente(idCliente, datosActualizados);

                if (exito) {
                alert("¡Cambio de agente guardado con éxito!");
                
                // 6. Limpieza y refresco visual de la interfaz
                Clt.limpiarFormularioCambioAgente();
                
                } else {
                throw new Error("El servicio no pudo procesar la actualización.");
                }

            } catch (error) {
                console.error("Error crítico al guardar el cambio de agente:", error);
                alert("No se pudo guardar el cambio. Por favor, revise la consola o intente más tarde.");
            }
            });
                        



            // -------------------------------------------------------------
            // 🔥 FIX CRÍTICO: DELEGACIÓN DE EVENTOS para Acciones en Tabla de Clientes
            // -------------------------------------------------------------
            document.getElementById('clients-table-body')?.addEventListener('click', (event) => {
                
                // 1. Botón de ELIMINAR
                const deleteButton = event.target.closest('.delete-btn');
                if (deleteButton) {
                    // La función handleDeleteClient espera que currentTarget sea el elemento con data-id.
                    // Creamos un objeto 'event' simulado para que la función funcione con la delegación.
                    const fakeEvent = {
                        currentTarget: deleteButton 
                    };
                    Clt.handleDeleteClient(fakeEvent);
                    return; 
                }
                
                // 2. Botón de EDITAR (Asumiendo clase 'edit-btn')
                const editButton = event.target.closest('.edit-btn');
                if (editButton) {
                    const clientId = editButton.dataset.id;
                    console.log("Click detectado en botón editar. ID:", clientId); // <--- ¡Log de prueba!
                    
                    if (clientId && typeof Clt.editClient === 'function') {
                        Clt.editClient(clientId);
                    } else {
                        console.error("Error: clientId no encontrado o Clt.editClient no es una función");
                    }
                }

            });

            // 1. Escuchar el envío del formulario de edición
            // En scripts.mjs (dentro de tu configuración de eventos inicial)
            document.getElementById('edit-client-form-element')?.addEventListener('submit', async (event) => {
                // Evitamos que la página se recargue
                event.preventDefault(); 
                
                // Llamamos a la función de guardado del módulo de clientes
                await Clt.handleEditClientSubmission(event);
            });

            // 2. Escuchar el botón de cancelar (para volver a la tabla)
            document.querySelector('.back-to-clients-btn')?.addEventListener('click', () => {
                document.getElementById('edit-client-form').style.display = 'none';
                document.getElementById('edit-client-form').classList.remove('active');
                document.getElementById('clients-view-content').classList.add('active');
                document.getElementById('clients-view-content').style.display = 'block'; // Asegurar que la tabla vuelva a verse
            });



            // Listeners para las pestañas de Agentes
            document.getElementById('agent-add-tab')?.addEventListener('click', () => {
                Ut.switchTab('agent-add-content', 'agent-add-tab');
            });
            document.getElementById('agent-view-tab')?.addEventListener('click', async () => {
                Ut.switchTab('agent-view-content', 'agent-view-tab');
                await Agt.renderAgentTable(); 
            });

            document.getElementById('commission-filter-form')?.addEventListener('submit', Agt.filterAndRenderAgentStatement);

            // --- Delegación de eventos para la Tabla de Agentes ---
            // Usamos el ID del cuerpo de la tabla para escuchar clics en sus botones
            document.getElementById('agent-table-body')?.addEventListener('click', async (event) => {
                
                // 1. Detectar clic en Editar
                const editBtn = event.target.closest('.btn-edit-agent');
                if (editBtn) {
                    // Obtenemos el ID del dataset del botón
                    const agentId = editBtn.dataset.id;
                    // Llamamos a la función del módulo Agentes pasándole el ID directamente
                    // o simulando el objeto que espera tu función handleEditAgent
                    await Agt.handleEditAgent({ currentTarget: editBtn });
                    return;
                }

                // 2. Detectar clic en Borrar
                const deleteBtn = event.target.closest('.btn-delete-agent');
                if (deleteBtn) {
                    const agentId = deleteBtn.dataset.id;
                    // Llamamos a la función de borrar del módulo Agentes
                    await Agt.handleDeleteAgent(agentId);
                    return;
                }
            });

            // scripts.mjs

            // Escuchar cambios en el select de agentes para liquidación
            document.getElementById('filter-agent-commission')?.addEventListener('change', () => {
                Agt.renderCommissionsPendingTable();
            });
            document.getElementById('filter-group-commission')?.addEventListener('change', () => {
                Agt.renderCommissionsPendingTable();
            });

            document.getElementById('nav-agentStatement')?.addEventListener('click', async () => {
                Ut.switchSection('agent-statement-section'); 
                await Agt.populateAgentStatementFilters(); // <--- Esta es la orden de llenado
            });


            // En scripts.mjs (asegúrate de que Agt sea la importación de 7_Agents.mjs)

            // En scripts.mjs
            const btnConsultar = document.getElementById('btn-generate-statement');

            if (btnConsultar) {
                btnConsultar.addEventListener('click', async (e) => {
                    e.preventDefault(); 
                    console.log("-> Botón detectado, llamando a filterAndRenderAgentStatement");
                    
                    // Usamos Agt (o como hayas importado 7_Agents.mjs)
                    try {
                        await Agt.filterAndRenderAgentStatement(e);
                    } catch (err) {
                        console.error("Error al ejecutar filtro:", err);
                    }
                });
            }

            // Listeners para las pestañas de Aseguradoras
            document.getElementById('insurers-add-tab')?.addEventListener('click', () => {
                Ut.switchTab('insurers-add-content', 'insurers-add-tab');
            });
            document.getElementById('insurers-view-tab')?.addEventListener('click', async () => {
                Ut.switchTab('insurers-view-content', 'insurers-view-tab');
                await Crs.renderInsurersTab();
            });

            // Lstener para la nueva seccion de recibos
            document.getElementById('add-receipts')?.addEventListener('click', async () => {
                Ut.switchTab('add-receipt-section','add-receipts');
                await Rcp.populatePolicyDropdownForReceipt(); 
                Plc.fillPolicyData('');
            });
   
            // Dentro de tu DOMContentLoaded o inicializador principal:
            document.getElementById('reciepts-alerts')?.addEventListener('click', async () => {
                Ut.switchTab("alerts-section", 'reciepts-alerts');
                
                const userDataRaw = localStorage.getItem('currentUser');
                let userRole = 'user';
                if (userDataRaw) {
                    const userObj = JSON.parse(userDataRaw);
                    userRole = (userObj.role || 'user').toLowerCase();
                }

                // Renderizado inicial
                await Rcp.renderPendingReceipts(userRole);
            });

            // ESCUCHA UNIFICADA PARA FILTROS
            // Usamos delegación de eventos o listeners directos si los selectores son estáticos en el HTML
            ['filter-aseguradora', 'alert-filter-ramo', 'filter-grupo', 'filter-agente'].forEach(id => {
                document.getElementById(id)?.addEventListener('change', () => {
                    // Llamamos a la función de filtrado que vive en tu módulo de recibos
                    Rcp.applyAlertFilters(); 
                });
            });

            // ⭐️ Listeners para la sección "Añadir Nuevo Recibo" ⭐️
            // 1. Listener para el SELECT de Pólizas (para auto-llenado)
            const polizaSelect = document.getElementById('new-receipt-poliza');
            if (polizaSelect) {
                polizaSelect.addEventListener('change', (event) => {
                    Plc.fillPolicyData(event.target.value); 
                });
            }

            // Dentro de la inicialización de Recibos
            const selectPoliza = document.getElementById('new-receipt-poliza');
            const collectiveSection = document.getElementById('receipt-collective-movements');
            const inputTipoPoliza = document.getElementById('auto-tipo-poliza');

            selectPoliza.addEventListener('change', async () => {
                // Esperamos un momento a que Plc.fillPolicyData llene los campos auto
                setTimeout(() => {
                    if (inputTipoPoliza.value === 'Colectiva') {
                        collectiveSection.style.display = 'block';
                    } else {
                        collectiveSection.style.display = 'none';
                        // Limpiar archivos si cambia a individual
                        document.getElementById('csv-altas-file').value = '';
                        document.getElementById('csv-bajas-file').value = '';
                    }
                }, 100); 
            });

            // 2. Listeners para el cálculo de comisión (al cambiar Monto o Porcentaje del Agente)
            const montoInput = document.getElementById('new-receipt-monto');
            const pctInput = document.getElementById('new-receipt-agent-paid-pct');

            if (montoInput) {
                montoInput.addEventListener('input', Agt.calculateAgentCommission);
            }
            if (pctInput) {
                pctInput.addEventListener('input', Agt.calculateAgentCommission);
            }

            // 3. Listener para el envío del formulario de Nuevo Recibo
            const addReceiptForm = document.getElementById('add-receipt-form');
            if (addReceiptForm) {
                addReceiptForm.addEventListener('submit', Rcp.handleAddReceiptSubmission);
            }

            // ---------Policies Listener-------------------------------------------

            // scripts.js (Añadir al final del DOMContentLoaded)

            // ⭐️ LISTENER PARA LOS BOTONES INTERNOS DE GESTIÓN DE PÓLIZAS ⭐️
            document.getElementById('policies-management-section').addEventListener('click', async (event) => {
                const targetId = event.target.id;
                let targetSection = null;
                console.log('Listener principal Unificado targetId',targetId);

                if (targetId === 'nav-policies') {
                    targetSection = 'policies-section'; // Ir a Ver/Añadir Pólizas
                } else if (targetId === 'nav-vencimiento') {
                    targetSection = 'alertas-section-combined'; // Ir a Alertas/Vencimientos
                }

                if (targetSection) {
                    Ut.switchSection(targetSection);

                    // ⭐️ Renderizado Condicional al llegar a la sección final ⭐️
                    if (targetSection === 'policies-section') {
                        await Plc.renderPoliciesTable(); // <-- Esta función solo renderiza la tabla, no el formulario
                    }
                    
                    // ⭐️ Renderizado Condicional al llegar a la sección final ⭐️
                    if (targetSection === 'policies-section') {
                        await Plc.renderPoliciesTable(); 
                    } else if (targetSection === 'alertas-section-combined') {
                        if (typeof Rcp.renderPendingReceipts === 'function') Rcp.renderPendingReceipts();
                    }
                }
            });

            // Listener para el botón "Volver al Dashboard" dentro de policies-management-section
            document.querySelector('#policies-management-section .back-to-dashboard-btn').addEventListener('click', () => {
                Ut.switchSection('dashboard-section');
            });

            // 1. LISTENER PARA LA PESTAÑA "AÑADIR PÓLIZA"
            document.getElementById('policies-add-tab')?.addEventListener('click', async () => {
                console.log("🔍 Evento detectado: Clic en pestaña Añadir Póliza");
                
                // Cambiamos la visibilidad de la pestaña
                Ut.switchTab('policies-add-content', 'policies-add-tab');
                
                // Ejecutamos la carga de datos (Agentes, Clientes, etc.)
                if (typeof Plc.initializePolicyForm === 'function') {
                    await Plc.initializePolicyForm();
                } else {
                    console.error("Error: Plc.initializePolicyForm no está definida.");
                }
            });

            // 2. LISTENER PARA LA PESTAÑA "VER LISTADO" (TABLA)
            document.getElementById('policies-view-tab')?.addEventListener('click', async () => {
                console.log("🔍 Evento detectado: Clic en pestaña Ver Listado");
                
                // Cambiamos la visibilidad de la pestaña
                Ut.switchTab('policies-view-content', 'policies-view-tab');
                
                // Refrescamos la tabla con datos actualizados
                if (typeof Plc.renderPoliciesTable === 'function') {
                    await Plc.renderPoliciesTable();
                } else {
                    console.error("Error: Plc.renderPoliciesTable no está definida.");
                }
            });

            // 3. LISTENER PARA EL BOTÓN "NUEVA PÓLIZA" (SI TIENES UN BOTÓN DE ACCIÓN RÁPIDA)
            document.getElementById('btn-nueva-poliza')?.addEventListener('click', async () => {
                console.log("🔍 Evento detectado: Clic en botón Nueva Póliza");
                
                // Si el botón está en el dashboard, primero cambiamos a la sección de gestión
                Ut.switchSection('policies-management-section');
                
                // Luego activamos la pestaña de añadir
                Ut.switchTab('policies-add-content', 'policies-add-tab');
                
                // Cargamos el formulario
                await Plc.initializePolicyForm();
            });

            // Localiza el botón o enlace de "Ver Pólizas" en tu menú
          
            document.addEventListener('click', async (e) => {
                // Si el clic fue en el botón de ver pólizas (ajusta el ID)
                if (e.target.id === 'btn-nav-view-policies' || e.target.closest('#btn-nav-view-policies')) {
                    const addSection = document.getElementById('policies-add-content');
                    if (addSection) addSection.style.display = 'none';

                    await renderPoliciesTable();
                    Ut.switchTab('policies-view-content', 'policies-view-tab');
                }

                // En el listener de scripts.mjs, añade un log para depurar:
                if (e.target.closest('.view-cert-btn')) {
                    const btn = e.target.closest('.view-cert-btn');
                    const pid = btn.getAttribute('data-policy-id'); // <--- Más confiable que dataset
                    const cid = btn.getAttribute('data-cert-id');
                    
                    console.log("🛠️ Captura Manual - PID:", pid, "CID:", cid);

                    if (pid && cid) {
                        Plc.showCertificateDetails(pid, cid);
                    } else {
                        console.error("❌ Error: Los atributos data- no están llegando al listener.");
                    }
                }

                // Acción: Ver Detalle del Certificado (Si tienes un botón de "ojo" o info)
                if (e.target.closest('.void-cert-btn')) {
                    const btn = e.target.closest('.void-cert-btn');
                    const pid = btn.getAttribute('data-policy-id');
                    const cid = btn.getAttribute('data-cert-id');
                    Plc.voidCertificate(pid, cid);
                }

                // Acción: Anular Certificado
                if (e.target.closest('.void-cert-btn')) {
                    const btn = e.target.closest('.void-cert-btn');
                    Plc.voidCertificate(btn.dataset.policyId, btn.dataset.certId);
                }

                // Acción: Eliminar Certificado
                if (e.target.closest('.delete-cert-btn')) {
                    const btn = e.target.closest('.delete-cert-btn');
                    const pid = btn.getAttribute('data-policy-id');
                    const cid = btn.getAttribute('data-cert-id');
                    Plc.deleteCertificate(pid, cid);
                }

// 🆕 NUEVO: Listener para el botón "+ Nuevo Recibo" desde el detalle de póliza
const addReceiptFromDetailBtn = e.target.closest('.btn-add-new-receipt');
if (addReceiptFromDetailBtn) {
    const policyId = addReceiptFromDetailBtn.getAttribute('data-policy-id');
    
    // 1. Navegamos a la sección de añadir recibos
    Ut.switchTab('add-receipt-section', 'add-receipts');
    
    // 2. Poblamos el dropdown y pre-seleccionamos la póliza
    await Rcp.populatePolicyDropdownForReceipt();
    const selectEl = document.getElementById('new-receipt-poliza');
    
    if (selectEl) {
        selectEl.value = policyId;

        // 🚀 AJUSTE CRÍTICO: Disparamos manualmente el evento 'change'
        // Esto hará que cualquier lógica que oculte/muestre la sección de Altas/Bajas se ejecute
        selectEl.dispatchEvent(new Event('change'));

        // 3. Ejecutamos el auto-llenado del formulario
        Plc.fillPolicyData(policyId);
    }
}



                // 🆕 NUEVO: Listener para "Guardar Estatus" (Prueba de persistencia en detalle)
                const updateStatusBtn = e.target.closest('.btn-update-receipt-status');
                if (updateStatusBtn) {
                    const policyId = updateStatusBtn.getAttribute('data-policy-id');
                    const newStatus = document.getElementById(`new-status-${policyId}`).value;
                    
                    // Aquí podrías llamar a una función para actualizar solo el estatus en la poliza
                    // Por ejemplo: await DataService.updatePolicyStatus(policyId, newStatus);
                    Ut.showMessage('success', `Estatus de póliza ${policyId} actualizado a ${newStatus}`);
                }

            });


            // Escuchadores para los botones de generar/guardar/cargar
            document.getElementById('nav-generate')?.addEventListener('click',await DtMg.generateFakeData); 
            document.getElementById('nav-save')?.addEventListener('click', DtMg.saveDataToFile);
            document.getElementById('nav-load')?.addEventListener('click', DtMg.loadDataFromFile); 
            // Nota: loadDataFromFile/saveDataToFile son para Archivo. Usamos las de localStorage.

            document.getElementById('save-segment-btn')?.addEventListener('click', Bdgt.handleSaveCreatingBudgetSegment);

            // Botón de envío de Email (Lógica de tu código)
            document.getElementById('send-renewal-email-btn')?.addEventListener('click', () => {
                const selectedPolicies = Array.from(document.querySelectorAll('.renewal-checkbox:checked'))
                    .map(checkbox => data.polizas[checkbox.dataset.policyId]);

                if (selectedPolicies.length === 0) {
                    Ut.showMessage('info', 'Por favor, selecciona al menos una póliza para enviar el email.');
                    return;
                }

                const renewalPolicies = [];
                const expiredPolicies = [];

                selectedPolicies.forEach(policy => {
                    if (Ut.getDaysUntilExpiration(policy.fecha_vencimiento) < 0) {
                        expiredPolicies.push(policy);
                    } else {
                        renewalPolicies.push(policy);
                    }
                });

                const renewalSubject = `Recordatorio de Renovación de Póliza`;
                const renewalBodyTemplate = (policy) => `Estimado/a ${data.clientes[policy.id_cliente]?.nombre_completo || 'cliente'},\n\nLe recordamos que su póliza N° ${policy.id_poliza} con ramo ${policy.ramo}, vence pronto. Por favor, contacte a su agente para coordinar la renovación.\n\nSaludos cordiales,\nSu Agente de Seguros`;

                const expiredSubject = `Aviso de Póliza Vencida - Oportunidad de Reactivación`;
                const expiredBodyTemplate = (policy) => `Estimado/a ${data.clientes[policy.id_cliente]?.nombre_completo || 'cliente'},\n\nSu póliza N° ${policy.id_poliza} con ramo ${policy.ramo} ha vencido el ${policy.fecha_vencimiento}. Para evitar la pérdida de su cobertura, por favor contacte a su agente lo antes posible para explorar opciones de reactivación. ¡Todavía hay tiempo para protegerse!\n\nSaludos cordiales,\nSu Agente de Seguros`;

                if (renewalPolicies.length > 0) {
                    Ut.sendEmails(renewalPolicies, renewalSubject, renewalBodyTemplate);
                }
                if (expiredPolicies.length > 0) {
                    Ut.sendEmails(expiredPolicies, expiredSubject, expiredBodyTemplate);
                }


                Ut.showMessage('success', `Emails generados para ${renewalPolicies.length} pólizas por vencer y ${expiredPolicies.length} pólizas vencidas.`);
            });

            // CORRECTO: Manejadores de eventos para los botones de recibos
            document.getElementById('mark-paid-btn')?.addEventListener('click', () => {
                Rcp.updateReceiptStatus('Pagado');
            });

            document.getElementById('mark-voided-btn')?.addEventListener('click', () => {
                Rcp.updateReceiptStatus('Anulado');
            });
            
            // Listener para la casilla "Seleccionar Todos"
            document.addEventListener('change', (event) => {
                if (event.target.id === 'select-all-renewals') {
                    document.querySelectorAll('.renewal-checkbox').forEach(checkbox => {
                        checkbox.checked = event.target.checked;
                    });
                }
            });

            // Listener para la función de SUBMISSION (Guardar Cambios de Cliente)
            const editClientForm = document.getElementById('edit-client-form-element');
            if (editClientForm) {
                editClientForm.addEventListener('submit', Clt.handleEditClientSubmission); 
            }

            // Listener para el formulario de EDICIÓN de Agentes
            const editAgentForm = document.getElementById('edit-agent-form-element');
            if (editAgentForm) {
                editAgentForm.addEventListener('submit', Agt.handleEditAgentSubmission);
            }

            // ⭐️ SOLUCIÓN: Listener para el botón de Liquidar Seleccionadas ⭐️
            document.getElementById('btn-liquidate-selected')?.addEventListener('click', Agt.handleLiquidateSelected);
            // -------------------------------------------------------------


            // Listener para el botón de CANCELAR/VOLVER (clientes)
            document.querySelector('.back-to-clients-btn')?.addEventListener('click', () => {
                document.getElementById('edit-client-form').classList.remove('active');
                document.getElementById('edit-client-form').style.display = 'none';
                document.getElementById('clients-view-content').classList.add('active');
            });


            // Listener para el botón de CANCELAR/VOLVER (agentes)
            document.querySelector('.back-to-agent-btn')?.addEventListener('click', () => {
                document.getElementById('edit-agent-form').classList.remove('active');
                document.getElementById('edit-agent-form').style.display = 'none';
                document.getElementById('agent-view-content').classList.add('active');
            });


            const exportPdfBtn = document.getElementById('export-pdf-btn');
                if (exportPdfBtn) {
                    // ⭐️ CAMBIO DE NOMBRE DE FUNCIÓN AQUÍ ⭐️
                    exportPdfBtn.addEventListener('click', Agt.exportAgentStatementToPDF);
                }

            // 1. Botón "Volver al Dashboard" (asumiendo que tiene la clase 'back-to-dashboard-btn')
            document.querySelector('#agent-magement-section .back-to-dashboard-btn')?.addEventListener('click', () => {
                Ut.switchSection('dashboard-section'); 
            });


            // 2. Botón "Gestión de Agentes"
            document.getElementById('nav-agents')?.addEventListener('click', () => {
                Ut.switchSection('agents-section'); // Navega a la sección de CRUD
            });

            // 3. Botón "Liquidacion de Comisiones"
            document.getElementById('nav-agentPaidcommissions')?.addEventListener('click', async () => {
                Ut.switchSection('agent-paidment-commissions-section'); 
                await Agt.renderAgentTable();             // Tabla de administración de agentes
                await Agt.renderCommissionsPendingTable()
            });

            // 4. Botón "Estado de Cuenta Agentes"
            document.getElementById('nav-agent-paid-statement')?.addEventListener('click', async () => {
                Ut.switchSection('agent-paidstatement-section'); // Navega a Estado de Cuenta
                await Agt.populateAgentPendingStatementFilters();
            });


            // -------------------------------------------------------------
            // 🔥 NUEVO LISTENER: Botón de Cierre de Sesión
            // -------------------------------------------------------------
            document.getElementById('nav-logout')?.addEventListener('click', () => {
                LgDf.handleLogout();
            });

        });
        //-------------------Fin Listener Principal Unificado-------------


        // 🎯 ESCUCHA GLOBAL DIRECTA (Simplificación absoluta propuesta por Luis)
        // 🎯 ESCUCHA GLOBAL DIRECTA (Calibrada con precisión para tu HTML)
        document.addEventListener('click', async (e) => {
            // Detectar si el clic fue en nuestro botón exclusivo de PDF
            const targetButton = e.target.closest('#btn-budget-GenPdf');
            
            if (targetButton) {
                console.log("🚀 [PDF NATIVO] Iniciando exportación del reporte completo...");
                e.preventDefault();

                // 🔍 CAPTURA DEFINITIVA: Apuntamos al contenedor padre absoluto de tu HTML
                const element = document.getElementById('budget-dashboard-section');

                if (!element) {
                    console.error("❌ Error: No se encontró el contenedor 'budget-dashboard-section' en el DOM.");
                    return;
                }

                // Ocultar temporalmente el botón para que no aparezca impreso en el PDF
                const btnContainer = document.getElementById('budget-pdf-button-container');
                if (btnContainer) btnContainer.style.visibility = 'hidden';

                try {
                    // Configuración optimizada para capturar textos micro y gráficos de tipo Canvas
                    const canvas = await html2canvas(element, {
                        scale: 2,           // Doble escala para conservar la nitidez HD de los números pequeños
                        useCORS: true,      // Soporte para recursos cruzados si los hay
                        logging: false,
                        allowTaint: false,  // Evita contaminar el canvas para que jsPDF pueda leerlo libremente
                        foreignObjectRendering: false // Desactivado para garantizar la compatibilidad con Chart.js
                    });

                    console.log("✅ Renderizado completo exitoso. Convirtiendo a documento PDF...");
                    const imgData = canvas.toDataURL('image/jpeg', 0.98);
                    
                    // Inicializar jsPDF en formato Carta y vertical
                    const { jsPDF } = window.jspdf;
                    const pdf = new jsPDF('p', 'mm', 'letter');
                    
                    const pageWidth = pdf.internal.pageSize.getWidth();   // ~215.9 mm
                    const pageHeight = pdf.internal.pageSize.getHeight(); // ~279.4 mm
                    
                    const margin = 15;
                    const imgWidth = pageWidth - (margin * 2); // Ancho útil en la hoja
                    
                    // Calcular la altura proporcional de la imagen para que no se deforme
                    const imgHeight = (canvas.height * imgWidth) / canvas.width;
                    
                    let yPosition = margin;

                    // Control dinámico multipágina por si los filtros y la gráfica empujan el contenido hacia abajo
                    if (imgHeight <= (pageHeight - (margin * 2))) {
                        pdf.addImage(imgData, 'JPEG', margin, yPosition, imgWidth, imgHeight);
                    } else {
                        let heightLeft = imgHeight;
                        let sourceY = 0;
                        while (heightLeft > 0) {
                            pdf.addImage(imgData, 'JPEG', margin, yPosition - sourceY, imgWidth, imgHeight);
                            heightLeft -= (pageHeight - (margin * 2));
                            sourceY += (pageHeight - (margin * 2));
                            if (heightLeft > 0) pdf.addPage();
                        }
                    }

                    // Descarga automática con el año en curso
                    pdf.save(`Reporte_Presupuesto_${new Date().getFullYear()}.pdf`);
                    console.log("🎉 ¡Reporte PDF completo descargado con éxito!");

                } catch (error) {
                    console.error("❌ Error en el proceso de renderizado del PDF:", error);
                } finally {
                    // Regresar el botón a la interfaz de usuario de forma segura
                    if (btnContainer) btnContainer.style.visibility = 'visible';
                }
            }
        });

        // 📍 UBICACIÓN: Dentro de tu función de inicialización de eventos del Budget Cerrado

        const btnGenPdf = document.getElementById('btn-budget-cerrado-GenPdf');
        if (btnGenPdf) {
            // Eliminamos cualquier listener previo para evitar duplicidad de descargas
            btnGenPdf.removeEventListener('click', exportClosedBudgetDashboardToPDF);
            btnGenPdf.addEventListener('click', exportClosedBudgetDashboardToPDF);
            console.log("🔌 Listener del botón 'Generar PDF' acoplado con éxito.");
        }        


        document.getElementById('generate-report-btn').addEventListener('click', () => {
            Ut.generatePdfReport();
        });

        // NEW: Handle form submission for editing a policy
        document.getElementById('edit-policy-form').addEventListener('submit', async function(event) {
            event.preventDefault();
            
            const policyId = document.getElementById('edit-policy-id').value;
            const policiesBase = await DataService.getPolizas();
            const policy = policiesBase[policyId];

            if (!policy) {
                Ut.showMessage('error', 'Póliza no encontrada para la edición.');
                return;
            }

            // Actualiza los datos de la póliza con los valores del formulario
            policy.id_cliente = document.getElementById('edit-policy-client').value;
            policy.id_aseguradora = document.getElementById('edit-policy-insurer').value;
            policy.ramo = document.getElementById('edit-policy-ramo').value;
            policy.agente = document.getElementById('edit-policy-agent').value;
            policy.fecha_inicio = document.getElementById('edit-policy-start-date').value;
            policy.fecha_vencimiento = document.getElementById('edit-policy-end-date').value;
            policy.valor_prima = parseFloat(document.getElementById('edit-policy-premium').value);
            policy.comision = parseFloat(document.getElementById('edit-policy-commission').value);
            policy.numero_recibo = document.getElementById('edit-policy-receipt-number').value;
            policy.monto_recibo = parseFloat(document.getElementById('edit-policy-receipt-amount').value);
            policy.estatus_recibo = document.getElementById('edit-policy-receipt-status').value;
            policy.fecha_estatus_recibo = document.getElementById('edit-policy-receipt-status-date').value;
            policy.observaciones = document.getElementById('edit-policy-notes').value;
            
            // Vuelve a calcular el estatus de la póliza
            policy.estatus = Plc.calculatePolicyStatus(policy.fecha_vencimiento);

            Ut.showMessage('success', `Póliza '${policyId}' actualizada con éxito.`);
            
            // Regresa a la vista de la tabla de pólizas
            Ut.switchSection('policies-section');
            Ut.switchTab('policies-view-content', 'policies-view-tab');
            Plc.renderPoliciesTable();
        });

        // NEW: Function to return from edit form to policies list
        document.getElementById('back-to-policies-list-from-edit-btn').addEventListener('click', () => {
            Ut.switchSection('policies-section');
            Ut.switchTab('policies-view-content', 'policies-view-tab');
            Plc.renderPoliciesTable();
        });

        // scripts.js (dentro de document.addEventListener('DOMContentLoaded', ...))
        // Listener for the Add Ramo button (Lógica asíncrona para guardar en DataService)
        document.getElementById('add-ramo-btn').addEventListener('click', async () => { 
            const newRamoInput = document.getElementById('new-ramo-input'); 
            const newRamoName = newRamoInput.value.trim();

            if (newRamoName) {
                // Generar un ID consistente
                const ramoId = newRamoName.toUpperCase().replace(/\s/g, '-').replace(/\./g, '');
                
                // 1. Verificar si el ramo ya existe
                const currentRamos = await DataService.getRamos();
                
                if (currentRamos[ramoId]) {
                    Ut.showMessage('warning', `El ramo '${newRamoName}' ya existe.`);
                    return;
                }
                
                // 2. Crear el objeto del nuevo ramo
                const newRamo = {
                    id: ramoId,
                    nombre: newRamoName.trim().toUpperCase()
                };
                
                // 3. Guardar el nuevo ramo de forma persistente
                await DataService.saveRamo(newRamo); 

                Ut.showMessage('success', `Ramo '${newRamoName.trim().toUpperCase()}' añadido correctamente.`);
                newRamoInput.value = '';
                
                // 4. Actualizar la UI
                await Plc.updateRamoSelectOptions(); 
                await Flt.updateFilterOptions(); 
            } else {
                Ut.showMessage('error', 'Por favor, ingresa un nombre para el ramo.');
            }

            // REEMPLAZAR CUALQUIER OTRA LLAMADA DE INICIALIZACIÓN POR ESTA:
            //initApp();

        });

        // NUEVO: Función para el botón de cancelar
        // En scripts.mjs, dentro del DOMContentLoaded o bloque de inicio
        document.querySelector('.back-to-insurers-btn')?.addEventListener('click', () => {
            document.getElementById('edit-insurer-form').style.display = 'none';
            document.getElementById('insurers-view-content').style.display = 'block';
        });

        // NUEVO: Manejador para el botón de cancelar en el formulario de edición
        document.querySelector('.back-to-clients-btn').addEventListener('click', () => {
            document.getElementById('edit-client-form').classList.remove('active');
            document.getElementById('clients-view-content').classList.add('active');
        });
        document.querySelector('.back-to-agent-btn').addEventListener('click', () => {
            document.getElementById('edit-agent-form').classList.remove('active');
            document.getElementById('agent-view-content').classList.add('active');
        });


        //----------Budget Listener------------------------------------------
        function initializeBudgetCreationListeners() {
            // ⭐️ Listener para el botón de Guardar Segmento
            document.getElementById('save-segment-btn')?.addEventListener('click', Bdgt.handleSaveCreatingBudgetSegment);
            
            // ⭐️ Listener para el botón de Cerrar Presupuesto
            //document.getElementById('close-annual-budget-btn')?.addEventListener('click', Bdgt.handleFinalizeAnnualBudget);

            const finalizeBtn = document.getElementById('close-annual-budget-btn');
            if (finalizeBtn) {
                finalizeBtn.onclick = async () => {
                    // Ejecutamos la función que ya tenemos definida para el cierre
                    await handleFinalizeAnnualBudget();
                };
            }


            // ⭐️ OBLIGATORIO: Asignar listeners a los filtros y inputs para activar el botón ⭐️
            
            // 1. Filtros Obligatorios (Año, Ramo, Tipo de Póliza)
            document.getElementById('annual-budget-year')?.addEventListener('change', Bdgt.checkCreateBudgetSaveConditions);
            document.getElementById('annual-budget-ramo')?.addEventListener('change', Bdgt.checkCreateBudgetSaveConditions);
            document.getElementById('annual-budget-type')?.addEventListener('change', Bdgt.checkCreateBudgetSaveConditions);
            
            // El filtro de Aseguradora no afecta la condición de guardado, pero se puede añadir si lo desea:
            document.getElementById('annual-budget-insurer')?.addEventListener('change', Bdgt.checkCreateBudgetSaveConditions);


            // 2. Inputs de Prima Mensual
            // Seleccionamos todos los inputs que tienen la clase 'monthly-prima-input'
            document.querySelectorAll('.monthly-prima-input').forEach(input => {
                // El evento 'input' se dispara inmediatamente al teclear un valor
                input.addEventListener('input', Bdgt.checkCreateBudgetSaveConditions); 
                // El evento 'change' se dispara al perder el foco (opcional, pero buena práctica)
                input.addEventListener('change', Bdgt.checkCreateBudgetSaveConditions); 
            });

            // 3. Iniciar la validación al cargar la vista por si hay valores preseleccionados
            Bdgt.checkCreateBudgetSaveConditions();

            // ⭐️ AÑADIR ESTA LÍNEA: Inicializar la tabla de historial ⭐️
            Bdgt.renderClosedBudgetSummaryTable();

        }


// scripts.js (AÑADIR AL FINAL)


//---------------------- Segunda Etapa----------------------------

        // scripts.js (NUEVA FUNCIÓN DE INICIALIZACIÓN ASÍNCRONA)
        // scripts.js (En el ámbito global, fuera de cualquier listener)
        // ... Aquí deben estar definidas las funciones initializeRamos, updateRamoSelectOptions, etc.
        // scripts.js (REEMPLAZAR tu función initApp existente)
        // scripts.js (Reemplace su función async function initApp() con esta versión)
        // scripts.js (Su función async function initApp() modificada)

        export async function initApp() {
            //console.log("Iniciando la aplicación y cargando datos asincrónicamente...");

            // 2. Cargar datos desde localStorage OJO CON ESTO.
            if (typeof loadInitialData === 'function' && typeof preloadinData === 'function') {
                await preloadinData();
                await loadInitialData(); 
            } else {
                console.warn("loadInitialData o preloadingData no está definida. La app podría iniciar sin datos.");
            }

            // ⭐️ 1. VERIFICACIÓN DE AUTENTICACIÓN (Punto de Control) ⭐️
            const isAuthenticated = LgDf.checkAuthStatus();
            
            if (!isAuthenticated) {
                // Si el usuario no está logueado, nos aseguramos de retirar el splash (si existe) 
                // para que la pantalla de Login no quede bloqueada.
                const splash = document.getElementById('app-splash-screen');
                if (splash) {
                    splash.classList.add('splash-hidden');
                }
                LgDf.setupLoginListeners(); // Solo configura los eventos del botón de login.
                return; // Detiene la ejecución de initApp.
            }
            
            // Obtener la referencia de la pantalla de bienvenida para usarla al finalizar
            const splash = document.getElementById('app-splash-screen');

            try {
                // LÓGICA DE CARGA PESADA (Solo se ejecuta si isAuthenticated es TRUE)
                LgDf.renderCurrentUser(); 

                //--------------------------------------------------------
                // 3. MIGRACIÓN: Garantiza que DataService.ramos tenga data
                await Plc.initializeRamos();
                await Plc.populateRamoSelects();

                // Las siguientes funciones pueblan los filtros del dashboard principal
                await Ut.updateSelectOptions(); 
                await Plc.updateRamoSelectOptions(); 
                await Flt.updateFilterOptions();

                // ⭐️ FIX CRÍTICO: CONTROL DE VISIBILIDAD Y VALOR DEL FILTRO DE AGENTE (DASHBOARD PRINCIPAL) ⭐️
                const user = LgDf.AuthService.getCurrentUser();

                const mainAgentFilterElement = document.getElementById('filter-agent'); 
                if (mainAgentFilterElement) {
                    // Asumiendo que el contenedor del filtro es el .filter-item
                    const container = mainAgentFilterElement.closest('.filter-item'); 
                    
                    if (container) {
                        if (user && user.role === 'AGENT') {
                            // Ocultar filtro
                            container.style.display = 'none';
                            // Forzar el valor del filtro al ID del agente logueado (CRÍTICO para applyFilters)
                            mainAgentFilterElement.value = user.agentId;
                        } else {
                            // Mostrar filtro para ADMIN/MANAGER
                            container.style.display = 'block';
                        }
                    }
                }
                // ------------------------------------------------------------------------------------------
                // ⭐️ NUEVO: Gestión de visibilidad para la Superintendencia ⭐️
                // Llamamos a la función que decide si mostrar o no el botón del sidebar
                SuperI.manageSuperIVisibility();
                
                // ⭐️ NUEVO: Configurar Listeners de la sección (botones internos del reporte) ⭐️
                SuperI.initSuperISection();

                // ⭐️ NUEVO: Event Listener para el botón del Sidebar ⭐️
                const navSuperi = document.getElementById('nav-superi');
                if (navSuperi) {
                    navSuperi.addEventListener('click', () => {
                        Ut.switchSection('superi-section');
                    });
                }
                //------------------------------------------------------------------------------------------
                
                // ⭐️ NUEVO: Ocultar los botones de gestión de agentes para el rol AGENTE ⭐️
                //Agt.manageAgentSectionVisibility(); // <-- ¡Llamada a la nueva función!
                // ----------------------------------------------------------------------

                // ⭐️ NUEVO: Ocultar los botones de gestión de clientes para el rol AGENTE ⭐️
                //Clt.manageClientChngAgentVisibility(); // <-- ¡Llamada a la nueva función!
                // ----------------------------------------------------------------------

                LgDf.manageGeneralBTNVisibility();

                // ✅ NUEVO: Llama a la función para cargar/crear los SELECTs de los filtros de presupuesto
                await FltBg.populateAllBudgetFilters(); 
                
                // Inicialización de la Interfaz y Servicios
                DtMg.updateDataVersionDisplay();
                Ut.setupEmailSender();

                // Renderizado Inicial
                Ut.switchSection('dashboard-section');
                Plc.renderPoliciesTable(); 

                // ✅ NUEVO: Renderizado del Dashboard de Presupuesto 
                // renderDashboard() llama a applyFilters(), que ahora usará el valor de agente forzado.
                Flt.renderDashboard(); 
                await FltBg.refreshBudgetDashboard(); 
                //---------------------------------------------------------

            } catch (error) {
                console.error("Error crítico durante la secuencia de inicialización de la app:", error);
            } finally {
                // ✨ CONTROL DE DURACIÓN EXTENDIDA DEL SPLASH SCREEN
                if (splash) {
                    // Mantenemos la pantalla de cortina por 2.5 segundos fijos para dar margen de renderizado
                    setTimeout(() => {
                        splash.classList.add('splash-hidden');
                        console.log("Módulos e interfaces sincronizados con éxito. Splash Screen retirado.");
                    }, 2500); 
                }
            }
        }




        // Variable global para evitar recrear el gráfico (Si usas Chart.js)
        let ramoChart = null; 


        //--------------------Fin APP---------------------
