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
    } catch {
        throw new Error('No se pudo conectar con la API. Verifica que Spring Boot esté encendido.');
    }

    if (respuesta.status === 204) return null;

    const datos = await respuesta.json().catch(() => null);
    if (respuesta.ok) return datos;

    const error = new Error(datos?.message ?? `El servidor respondió con error ${respuesta.status}`);
    error.status = respuesta.status; // por ejemplo 404, para saber qué pasó
    throw error;
}