import { API_URL } from './config.js';

export async function pedir(ruta = '', { metodo = 'GET', cuerpo } = {}) {
    const encabezados = {};
    if (cuerpo !== undefined) {
        encabezados['Content-Type'] = 'application/json';
    }

    let respuesta;
    try {
        respuesta = await fetch(API_URL + ruta, {
            method: metodo,
            headers: encabezados,
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
        });
    } catch (error) {
        // Aquí caen todos los fallos de red: servidor apagado o dormido, CORS, dirección equivocada...
        console.error('No se pudo llamar a', API_URL + ruta, error);
        const enLocal = API_URL.startsWith('http://localhost');
        throw new Error(enLocal
            ? `No se pudo conectar con la API (${API_URL}). Verifica que Spring Boot esté encendido.`
            : 'No se pudo conectar con el servidor. Si estuvo inactivo puede tardar hasta un minuto en despertar: espera y pulsa "Reintentar".');
    }

    if (respuesta.status === 204) return null;

    const datos = await respuesta.json().catch(() => null);
    if (respuesta.ok) return datos;

    const error = new Error(datos?.message ?? `El servidor respondió con error ${respuesta.status}`);
    error.status = respuesta.status; // por ejemplo 404, para saber qué pasó
    throw error;
}