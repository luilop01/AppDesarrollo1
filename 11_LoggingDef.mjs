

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
import * as SuperI from './12_SuperI.mjs';


import { DataService } from "./scripts.mjs";
import { localDatabase } from "./scripts.mjs"; 

import * as Principal from "./scripts.mjs"

let currentUser=null;

//------------------Desarrollo del la aplicacion multi Usuario


// scripts.js (Reemplazar la definición de AuthService)

        export const AuthService = {

            /**
             * Devuelve el objeto del usuario logueado.
             * Prioriza la variable global 'currentUser' y luego el localStorage.
             * @returns {object|null} El usuario actual con role y agentId.
             */
            getCurrentUser: () => {
                // CRÍTICO 1: Intenta obtener el estado de la variable global (la más reciente)
                // Usamos window.currentUser para asegurar que accedemos a la variable global 'let currentUser'.
                if (window.currentUser && window.currentUser.username) {
                    return window.currentUser;
                }
                
                // CRÍTICO 2: Si no está en global, intenta obtenerlo de localStorage
                const storedUser = localStorage.getItem('currentUser');
                if (storedUser) {
                    try {
                        const user = JSON.parse(storedUser);
                        // Si la variable global es 'null', la inicializamos
                        if (!window.currentUser) {
                            window.currentUser = user; 
                        }
                        return user;
                    } catch (e) {
                        console.error("Error parsing currentUser from localStorage:", e);
                        return null;
                    }
                }
                
                // Si no hay usuario logueado
                return null;
            },
            
            // Función para limpiar el estado de autenticación (logout)
            logout: () => {
                window.currentUser = null;
                localStorage.removeItem('currentUser');
            },

            // La función 'login' anterior ya no es necesaria si usamos handleLogin.
            // Solo se deja un placeholder para compatibilidad si su app la usa:
            async login(name, role = 'Broker', agentId = null) {
                await new Promise(resolve => setTimeout(resolve, 50));
                window.currentUser = { 
                    username: name,
                    name: name, // Asumiendo que el campo 'name' es el nombre visible
                    role: role, 
                    agentId: agentId
                };
                localStorage.setItem('currentUser', JSON.stringify(window.currentUser));
            }
        };

        // scripts.js (Nueva función de UI)
        /**
         * Actualiza el DOM para mostrar el usuario y rol actual.
         */
        export function renderCurrentUser() {
            const user = AuthService.getCurrentUser();
            
            // Asumiendo que existe un elemento con ID 'current-user-info' para mostrar el nombre
            const userInfoElement = document.getElementById('current-user-info');
            
            // Si la aplicación no tiene un elemento para esto, lo crearemos en index.html
            if (userInfoElement) {
                if (user.isAuthenticated) {
                    userInfoElement.innerHTML = `
                        <i class="fas fa-user-circle"></i> 
                        <span>${user.name}</span>
                        <small>(${user.role})</small>
                    `;
                    userInfoElement.style.display = 'flex';
                    //renderLogoutButton(); // ⭐️ Llamada a la nueva función
                    handleLogout();

                } else {
                    // Limpiar la info si no hay usuario
                    userInfoElement.innerHTML = '<span>Modo Invitado</span>';
                    userInfoElement.style.display = 'none'; // Ocultar si no hay usuario, si prefieres
                    //removeLogoutButton(); // ⭐️ Llamada a la nueva función            

                }
            }
        }

        // scripts.js (Nuevas funciones de control de Autenticación)
        /**
         * Controla la visibilidad de la aplicación y la pantalla de login.
         * Usa la manipulación directa de style.display para anular conflictos.
         */
        // scripts.js (Modificar checkAuthStatus)

        export function checkAuthStatus() {
            const storedUser = localStorage.getItem('currentUser');
            const logoutBtn = document.getElementById('nav-logout');

            if (storedUser) {
                try {
                    currentUser = JSON.parse(storedUser);
                    Principal.toggleAppVisibility(true); 

                    if (logoutBtn) {
                        logoutBtn.style.setProperty('display', 'block', 'important'); 
                    }
                    
                    if (typeof renderCurrentUser === 'function') {
                        renderCurrentUser(); 
                    }

                    // 🆕 LLAMADA CRÍTICA: Aplicar permisos al cargar/refrescar
                    applyUIPermissions();

                    return true;
                } catch (e) {
                    console.error("Error al parsear currentUser:", e);
                }
            }
            
            Principal.toggleAppVisibility(false);
            if (logoutBtn) {
                logoutBtn.style.setProperty('display', 'none', 'important');
            }
            
            // 🆕 Limpiar permisos si no hay sesión
            applyUIPermissions();
            
            return false;
        }

        /**
         * Configura el listener del botón de login y se llama una sola vez al inicio.
         */
        export function setupLoginListeners() {
            const loginButton = document.getElementById('login-button');
            if (loginButton) {
                // Primero, eliminar listener previo para evitar duplicados
                loginButton.removeEventListener('click', handleLogin); 
                loginButton.addEventListener('click', handleLogin);
            }
        }

        /**
         * Maneja el intento de login simulado.
         */

        // scripts.js (Versión limpia y final de handleLogin)

        export async function handleLogin() { 
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;
            const loginMessage = document.getElementById('login-message');
            loginMessage.textContent = ''; 

            //console.log("hadleLogin username:", username," / password:", password);
            
            // ⭐️ CRÍTICO FIX 1: Buscar al usuario específico. Antes leía toda la base de datos.
            console.log("handleLogin() username / localDatabase.users",username,localDatabase.users[username])
            const user = localDatabase.users[username]; 
            //console.log("hadleLogin user:", user);

            // Verificación de credenciales (el resto de sus logs de depuración)
            if (!user) {
                loginMessage.textContent = 'Usuario no encontrado.';
                return;
            }
            //console.log("hadleLogin user.password :",user.password);
            //console.log("hadleLogin if1 :", (user && user.password === password));
            

            if (user && user.password === password) {
                
                // ⭐️ CRÍTICO FIX 2: Crear el objeto currentUser, asegurando el campo agentId ⭐️
                currentUser = {
                    ...user, // Copia las propiedades existentes (username, role, name, etc.)
                    agentId: user.username // <-- ¡Esto garantiza que el filtro en DataService funcione!
                }; 
                
                // 1. GUARDAR ESTADO DE AUTENTICACIÓN
                localStorage.setItem('currentUser', JSON.stringify(currentUser));
                
                // 2. CAMBIO INMEDIATO DE LA UI
                if (typeof Principal.toggleAppVisibility === 'function') Principal.toggleAppVisibility(true); 

                // ⭐️ 3. INICIALIZAR LA APLICACIÓN ⭐️
                // initApp() se encarga de llamar a renderPoliciesTable, etc.
                await Principal.initApp(); 


// 🆕 LLAMADA CRÍTICA: Configurar la UI según el nuevo rol logueado
applyUIPermissions();


                
                // (OPCIONAL pero buena práctica)
                //if (typeof applyUserPermissions === 'function') applyUserPermissions(); 
                
                // 4. MENSJE DE ÉXITO 
                if (typeof Ut.showMessage === 'function') {
                    Ut.showMessage('success', `¡Bienvenido, ${currentUser.name}! Rol: ${currentUser.role.toUpperCase()}`);
                }

            } else {
                loginMessage.textContent = 'Credenciales incorrectas. Inténtalo de nuevo.';
            }
        }

        export function handleLogout() {
            console.log("Iniciando proceso de cierre de sesión...");

            try {
                // 1. Mostrar el mensaje PRIMERO
                if (typeof Ut.showMessage === 'function') {
                    Ut.showMessage('info', 'Sesión cerrada y memoria purgada exitosamente.');
                }

                // 2. Limpiar sesión en AuthService (Esto borra el LocalStorage)
                AuthService.logout();
                currentUser = null; 

                // 3. REGLA DE SEGURIDAD: Purgar memoria sensible de localDatabase
                // Mantenemos 'users' para permitir el re-login sin refrescar
                localDatabase.clientes = {};
                localDatabase.polizas = {};
                localDatabase.polizasHistoricas = {};
                localDatabase.presupuestos = {};
                localDatabase.presupuestosCerrados = {};
                localDatabase.recibos = {};
                
                console.log("Memoria purgada correctamente.");

                // 4. Cambiar la interfaz al Login
                Principal.toggleAppVisibility(false); 

                // 5. Limpieza de selectores (si existen)
                if (typeof Ut.updateSelectOptions === 'function') {
                    Ut.updateSelectOptions(); 
                }

            } catch (error) {
                console.error("Error durante el logout:", error);
                // Forzamos el login aunque haya error para no dejar la sesión abierta
                Principal.toggleAppVisibility(false);
            }
        }

        /**
         * Controla la visibilidad de elementos basados en el rol del usuario actual.
         */
        export function applyUIPermissions() {
            const user = AuthService.getCurrentUser();
            const adminFields = document.querySelectorAll('.admin-only');

            if (!user) {
                // Si no hay usuario, ocultamos todo lo sensible por seguridad
                adminFields.forEach(field => field.style.setProperty('display', 'none', 'important'));
                return;
            }

            const isAdmin = user.role.toLowerCase() === 'admin' || user.role.toLowerCase() === 'administrador';

            if (isAdmin) {
                // Si es admin, mostramos los campos (usamos 'flex' para mantener tu diseño de gap/alineación)
                adminFields.forEach(field => field.style.setProperty('display', 'flex', 'important'));
                console.log("🔓 Permisos de Administrador aplicados a la UI.");
            } else {
                // Si es Agente/Broker, ocultamos los filtros avanzados
                adminFields.forEach(field => field.style.setProperty('display', 'none', 'important'));
                console.log("🔒 Restricciones de Agente aplicadas a la UI.");
            }
        }


//--------------------Manejo de visibilidad de la aplicación y permisos de UI-----------------


        export function manageGeneralBTNVisibility() {
            const user = AuthService.getCurrentUser();
            
            // IDs de los botones de navegación a ocultar.

            //-------Sidebar--------

            const manageCarriersBtn = document.getElementById('nav-insurers'); // Recursos
            const manageResourcesBtn = document.getElementById('nav-resources'); // Recursos

            //-------Comisiones de Agente--------
            const manageAgentsBtn = document.getElementById('nav-agents');            // Gestión de Agentes
            const liquidateBtn = document.getElementById('nav-agentPaidcommissions'); // Liquidacion de Comisiones 

            //-------Cambio de Agente--------
            const clientAgntChgNavBtn = document.getElementById('clients-AgtChg-tab'); // Navegación a Cambio de Agente (si quieres ocultarla también)

            //-----------Tarjetas de Gestion de Crear Budget-------------------
            const tarjetaBugetSuggest= document.getElementById('card-strategy-suggested'); // Tarjeta de Sugerencia de Presupuesto
            const tarjetaBudgetClose= document.getElementById('card-Closed-Budgets-Section');// Tarjeta de Presupuestos Cerrados

            // Verificar tipo de usuario
            if (user && user.role === 'AGENT') {
                // Ocultar botones de gestión para el AGENTE

                //-----No mostar Aseguradoras--------
                if (manageCarriersBtn) {
                    manageCarriersBtn.style.display = 'none';
                }

                //-----No mostar Recursos--------
                if (manageResourcesBtn) {
                    manageResourcesBtn.style.display = 'none';
                }

                //-----No mostar Liquidar Comisiones de Agente--------
                if (manageAgentsBtn) {
                    manageAgentsBtn.style.display = 'none';
                }
                if (liquidateBtn) {
                    liquidateBtn.style.display = 'none';
                }

                //-----No mostar Cambio de Agente--------
                if (clientAgntChgNavBtn) {
                    clientAgntChgNavBtn.style.display = 'none';
                }
                
                //-----No mostar Tarjeta de Sugerencia de Presupuesto--------
                if (tarjetaBugetSuggest) {
                    tarjetaBugetSuggest.style.display = 'none';
                }
                    //-----No mostar Tarjeta de Presupuestos Cerrados--------   
                if (tarjetaBudgetClose) {
                    tarjetaBudgetClose.style.display = 'none';
                }


            } else {
                // Mostrar botones para ADMIN/MANAGER

                //-----Mostar Aseguradoras--------
                if (manageCarriersBtn) {
                    manageCarriersBtn.style.display = 'block';
                }
                //-----Mostar Recursos--------
                if (manageResourcesBtn) {
                    manageResourcesBtn.style.display = 'block';
                }
                //-----Mostar Liquidar Comisiones de Agente--------
                if (manageAgentsBtn) {
                    manageAgentsBtn.style.display = 'block';
                }
                if (liquidateBtn) {
                    liquidateBtn.style.display = 'block';
                }

                //-----Mostar Cambio de Agente--------
                if (clientAgntChgNavBtn) {
                    clientAgntChgNavBtn.style.display = 'block';
                }

                //-----Mostar Tarjeta de Sugerencia de Presupuesto--------
                if (tarjetaBugetSuggest) {
                    tarjetaBugetSuggest.style.display = 'block';
                }
                //-----Mostar Tarjeta de Presupuestos Cerrados--------
                if (tarjetaBudgetClose) {
                    tarjetaBudgetClose.style.display = 'block';
                }

            }
        }









