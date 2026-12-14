import { useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { ConfirmModal } from '../../../../shared/components/ConfirmModal';
import {
    SincronizacionService,
    mensajeDeError,
    type ResultadoSincronizacion,
} from '../../data/SincronizacionService';

type Accion = 'sync' | 'periodos';

const ETIQUETAS: Record<string, string> = {
    egresados_procesados_total: 'Egresados revisados',
    nuevos_insertados: 'Egresados nuevos agregados',
    existentes_ignorados: 'Ya existían (sin cambios)',
    periodos_nuevos: 'Periodos nuevos',
    programas_nuevos: 'Programas nuevos',
    errores: 'Errores',
    total_errores: 'Errores',
    // actualizar-periodos
    egresados_procesados: 'Egresados revisados',
    actualizados: 'Periodos corregidos',
    sin_periodo_externo: 'Sin periodo en Platinum',
    periodo_no_encontrado: 'Periodo no encontrado en la base',
};

const ESTADOS: Record<string, string> = {
    completado: 'completada',
    parcial: 'con errores',
    fallido: 'fallida',
};

type TipoAviso = 'ok' | 'parcial' | 'error';

const ESTILO_AVISO: Record<TipoAviso, string> = {
    ok: 'bg-emerald-50 text-emerald-700',
    parcial: 'bg-amber-50 text-amber-800',
    error: 'bg-rose-50 text-rose-700',
};

// El back responde 200 aunque la operación falle o quede a medias; el color sale del status.
function avisoDe(accion: Accion, status?: string): { tipo: TipoAviso; texto: string } {
    const que = accion === 'sync' ? 'La sincronización' : 'La actualización de periodos';
    if (status === 'fallido') return { tipo: 'error', texto: `${que} falló. Revisa los errores de abajo.` };
    if (status === 'parcial') return { tipo: 'parcial', texto: `${que} terminó con errores. Revisa la lista de abajo.` };
    return { tipo: 'ok', texto: accion === 'sync' ? 'Sincronización terminada.' : 'Periodos actualizados.' };
}

const CONFIRMACION: Record<Accion, { titulo: string; mensaje: string; boton: string }> = {
    sync: {
        titulo: 'Traer egresados de Platinum',
        mensaje:
            'Se van a agregar a la base los egresados nuevos que haya en Platinum. Los que ya existen no se modifican. Puede tardar varios minutos. ¿Continuar?',
        boton: 'Sí, sincronizar',
    },
    periodos: {
        titulo: 'Actualizar periodos',
        mensaje:
            'Se va a revisar en Platinum el periodo de egreso de cada egresado y se corregirá en la base. Puede tardar varios minutos. ¿Continuar?',
        boton: 'Sí, actualizar',
    },
};

function mostrarValor(valor: unknown): string {
    if (Array.isArray(valor)) return valor.length === 0 ? '0' : String(valor.length);
    if (valor !== null && typeof valor === 'object') return JSON.stringify(valor);
    return valor === undefined || valor === null ? '—' : String(valor);
}

function listaDeErrores(resultado: ResultadoSincronizacion): string[] {
    const errores = resultado.extra.errores ?? resultado.resumen.errores;
    if (!Array.isArray(errores)) return [];
    return errores.map((e) => (typeof e === 'string' ? e : JSON.stringify(e)));
}

export function SincronizacionPage() {
    const [periodoDesde, setPeriodoDesde] = useState('');
    const [periodoHasta, setPeriodoHasta] = useState('');
    const [confirmar, setConfirmar] = useState<Accion | null>(null);
    const [enCurso, setEnCurso] = useState<Accion | null>(null);
    const [resultado, setResultado] = useState<{ accion: Accion; datos: ResultadoSincronizacion } | null>(null);
    const [aviso, setAviso] = useState<{ tipo: TipoAviso; texto: string } | null>(null);

    const ejecutar = async () => {
        if (!confirmar) return;
        const accion = confirmar;
        setConfirmar(null);
        setEnCurso(accion);
        setAviso(null);
        setResultado(null);
        try {
            const datos =
                accion === 'sync'
                    ? await SincronizacionService.sincronizarEgresados({
                          periodo_from: periodoDesde,
                          periodo_to: periodoHasta,
                      })
                    : await SincronizacionService.actualizarPeriodos();
            setResultado({ accion, datos });
            setAviso(avisoDe(accion, datos.status));
        } catch (err) {
            setAviso({
                tipo: 'error',
                texto: mensajeDeError(
                    err,
                    accion === 'sync'
                        ? 'No se pudo sincronizar con Platinum.'
                        : 'No se pudieron actualizar los periodos.'
                ),
            });
        } finally {
            setEnCurso(null);
        }
    };

    const ocupado = enCurso !== null;
    const errores = resultado ? listaDeErrores(resultado.datos) : [];
    const filas = resultado
        ? Object.entries({ ...resultado.datos.resumen, ...resultado.datos.extra }).filter(
              ([clave]) => clave !== 'errores'
          )
        : [];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold text-slate-900">Sincronizar egresados</h1>
                <p className="text-sm text-slate-500">
                    Trae los egresados desde Platinum y corrige sus periodos. Solo administradores.
                </p>
            </div>

            {aviso && (
                <div
                    role={aviso.tipo === 'ok' ? 'status' : 'alert'}
                    className={`rounded-xl px-4 py-3 text-sm ${ESTILO_AVISO[aviso.tipo]}`}
                >
                    {aviso.texto}
                </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
                    <div>
                        <h2 className="text-base font-semibold text-slate-900">Traer egresados de Platinum</h2>
                        <p className="text-sm text-slate-500">
                            Agrega los egresados nuevos. Los que ya existen no se modifican.
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="text-sm text-slate-600">
                            Periodo desde (opcional)
                            <input
                                value={periodoDesde}
                                onChange={(e) => setPeriodoDesde(e.target.value)}
                                placeholder="ej. 231"
                                disabled={ocupado}
                                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/30"
                            />
                        </label>
                        <label className="text-sm text-slate-600">
                            Periodo hasta (opcional)
                            <input
                                value={periodoHasta}
                                onChange={(e) => setPeriodoHasta(e.target.value)}
                                placeholder="ej. 243"
                                disabled={ocupado}
                                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900/30"
                            />
                        </label>
                    </div>
                    <p className="text-xs text-slate-400">
                        Si los dejas vacíos se revisan todos los periodos (tarda más).
                    </p>
                    <button
                        type="button"
                        onClick={() => setConfirmar('sync')}
                        disabled={ocupado}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <RefreshCw size={16} className={enCurso === 'sync' ? 'animate-spin' : ''} />
                        {enCurso === 'sync' ? 'Sincronizando…' : 'Sincronizar'}
                    </button>
                </div>

                <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
                    <div>
                        <h2 className="text-base font-semibold text-slate-900">Actualizar periodos</h2>
                        <p className="text-sm text-slate-500">
                            Revisa en Platinum el periodo de egreso de cada egresado y lo corrige en la base.
                            Sirve para los egresados que aparecen sin cohorte.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setConfirmar('periodos')}
                        disabled={ocupado}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-900 px-4 py-2 text-sm font-medium text-blue-900 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <CalendarDays size={16} className={enCurso === 'periodos' ? 'animate-pulse' : ''} />
                        {enCurso === 'periodos' ? 'Actualizando…' : 'Actualizar periodos'}
                    </button>
                </div>
            </div>

            {ocupado && (
                <p className="text-sm text-slate-500">
                    Esto puede tardar varios minutos. No cierres ni recargues la página.
                </p>
            )}

            {resultado && (
                <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5">
                    <h2 className="text-base font-semibold text-slate-900">
                        Resumen {resultado.accion === 'sync' ? 'de la sincronización' : 'de la actualización'}
                        {resultado.datos.status ? ` (${ESTADOS[resultado.datos.status] ?? resultado.datos.status})` : ''}
                    </h2>
                    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {filas.map(([clave, valor]) => (
                            <div key={clave} className="rounded-xl bg-slate-50 px-4 py-3">
                                <dt className="text-xs uppercase text-slate-500">{ETIQUETAS[clave] ?? clave}</dt>
                                <dd className="text-lg font-semibold text-slate-900">{mostrarValor(valor)}</dd>
                            </div>
                        ))}
                    </dl>
                    {errores.length > 0 && (
                        <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                            <p className="font-medium">Errores ({errores.length}):</p>
                            <ul className="mt-1 list-disc pl-5">
                                {errores.slice(0, 10).map((e, i) => (
                                    <li key={i}>{e}</li>
                                ))}
                            </ul>
                            {errores.length > 10 && <p className="mt-1">…y {errores.length - 10} más.</p>}
                        </div>
                    )}
                </div>
            )}

            <ConfirmModal
                isOpen={confirmar !== null}
                title={confirmar ? CONFIRMACION[confirmar].titulo : ''}
                message={confirmar ? CONFIRMACION[confirmar].mensaje : ''}
                confirmText={confirmar ? CONFIRMACION[confirmar].boton : 'Confirmar'}
                variant="warning"
                onConfirm={ejecutar}
                onCancel={() => setConfirmar(null)}
            />
        </div>
    );
}
