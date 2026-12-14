import { apiClient } from '../../../core/api.config';

const BASE = '/egresado';

// Traer egresados de Platinum puede tardar varios minutos; el apiClient
// general corta a los 10 s, así que aquí se da más tiempo solo a estas llamadas.
const TIEMPO_MAXIMO = 10 * 60 * 1000;

export interface FiltrosSincronizacion {
    periodo_from?: string;
    periodo_to?: string;
}

export interface ResultadoSincronizacion {
    status?: string;
    resumen: Record<string, unknown>;
    extra: Record<string, unknown>;
}

// El back responde { error: '...' } o { error: { detail: '...' } } (502 de Platinum).
export function mensajeDeError(err: unknown, porDefecto: string): string {
    const e = err as {
        code?: string;
        response?: { data?: { error?: string | { detail?: string } } };
    };
    if (e?.code === 'ECONNABORTED') {
        return 'La sincronización tardó demasiado. Intenta con un rango de periodos más pequeño.';
    }
    const error = e?.response?.data?.error;
    if (typeof error === 'string') return error;
    if (error && typeof error === 'object' && error.detail) return error.detail;
    return porDefecto;
}

function soloConValor(filtros: FiltrosSincronizacion): Record<string, string> {
    const limpios: Record<string, string> = {};
    for (const [clave, valor] of Object.entries(filtros)) {
        if (typeof valor === 'string' && valor.trim() !== '') limpios[clave] = valor.trim();
    }
    return limpios;
}

function leerRespuesta(data: unknown): ResultadoSincronizacion {
    const cuerpo = (data ?? {}) as {
        data?: { attributes?: Record<string, unknown> } & Record<string, unknown>;
        meta?: Record<string, unknown>;
    };
    const attrs = (cuerpo.data?.attributes ?? cuerpo.data ?? {}) as Record<string, unknown>;
    const resumen = (attrs.resumen ?? attrs) as Record<string, unknown>;
    return {
        status: typeof attrs.status === 'string' ? attrs.status : undefined,
        resumen,
        extra: cuerpo.meta ?? {},
    };
}

export const SincronizacionService = {
    // POST /egresado/sync — trae de Platinum los egresados nuevos (solo admin).
    sincronizarEgresados: async (
        filtros: FiltrosSincronizacion = {}
    ): Promise<ResultadoSincronizacion> => {
        const { data } = await apiClient.post(`${BASE}/sync`, null, {
            params: soloConValor(filtros),
            timeout: TIEMPO_MAXIMO,
        });
        return leerRespuesta(data);
    },

    // POST /egresado/actualizar-periodos — corrige el periodo de los egresados (solo admin).
    actualizarPeriodos: async (): Promise<ResultadoSincronizacion> => {
        const { data } = await apiClient.post(`${BASE}/actualizar-periodos`, null, {
            timeout: TIEMPO_MAXIMO,
        });
        return leerRespuesta(data);
    },
};
