import { useEffect, useState } from 'react';
import { EgresadoService } from '../../data/EgresadoService';
import { GrupoService } from '../../data/GrupoService';
import { codigoPeriodo, nombrePeriodo, type Cohorte, type Egresado } from '../../domain/Egresado';
import type { Grupo } from '../../domain/Grupo';
import { useAlert } from '../../../../shared/components/Alert';

type Modo = 'cohortes' | 'buscar' | 'copiar';

interface AgregarMiembrosPanelProps {
    grupoId: string;
    onAdded: () => void;
}

// F12 / B14: panel para agregar miembros a un grupo de tres formas:
// por periodos de egreso (varios o todos), buscando personas concretas, o copiando los
// miembros de otro grupo. Se apoya en los endpoints que el backend ya expone.

// El back de grupos responde { error: 'texto' } (no JSON:API), p. ej. si hay egresados inactivos
const mensajeServidor = (err: unknown): string | undefined => {
    const e = (err as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
    return typeof e === 'string' ? e : undefined;
};

export const AgregarMiembrosPanel = ({ grupoId, onAdded }: AgregarMiembrosPanelProps) => {
    const alert = useAlert();
    const [modo, setModo] = useState<Modo>('cohortes');
    const [working, setWorking] = useState(false);

    // Modo por periodo de egreso
    const [cohortes, setCohortes] = useState<Cohorte[]>([]);
    const [cohortesSel, setCohortesSel] = useState<number[]>([]);

    // Modo buscar
    const [query, setQuery] = useState('');
    const [resultados, setResultados] = useState<Egresado[]>([]);
    const [buscando, setBuscando] = useState(false);
    const [seleccionados, setSeleccionados] = useState<number[]>([]);

    // Modo copiar
    const [grupos, setGrupos] = useState<Grupo[]>([]);
    const [grupoOrigen, setGrupoOrigen] = useState('');

    useEffect(() => {
        EgresadoService.getCohortes().then(setCohortes).catch(() => {});
        GrupoService.getAll().then(setGrupos).catch(() => {});
    }, []);

    const toggleCohorte = (value: number) =>
        setCohortesSel(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);

    const agregarPorCohortes = async () => {
        if (cohortesSel.length === 0) { alert.warning('Sin periodos', 'Selecciona al menos un periodo de egreso.'); return; }
        setWorking(true);
        try {
            for (const cohorte of cohortesSel) {
                await GrupoService.importMembers(grupoId, { cohorte });
            }
            alert.success('Listo', `Se importaron ${cohortesSel.length} periodo(s) de egreso al grupo.`);
            setCohortesSel([]);
            onAdded();
        } catch {
            alert.error('Error', 'No se pudieron importar los periodos de egreso.');
        } finally { setWorking(false); }
    };

    const agregarTodas = async () => {
        setWorking(true);
        try {
            await GrupoService.importMembers(grupoId, {});
            alert.success('Listo', 'Se importaron todos los egresados al grupo.');
            onAdded();
        } catch {
            alert.error('Error', 'No se pudo importar.');
        } finally { setWorking(false); }
    };

    const buscar = async () => {
        setBuscando(true);
        try {
            const res = await EgresadoService.getEgresados({ busqueda: query.trim() }, 1, 30);
            setResultados(res.data);
        } catch {
            alert.error('Error', 'No se pudo buscar egresados.');
        } finally { setBuscando(false); }
    };

    const toggleSel = (id: number) =>
        setSeleccionados(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

    const agregarSeleccionados = async () => {
        if (seleccionados.length === 0) { alert.warning('Nada seleccionado', 'Elige al menos un egresado.'); return; }
        setWorking(true);
        try {
            await GrupoService.addMembers(grupoId, seleccionados);
            alert.success('Listo', `Se agregaron ${seleccionados.length} egresado(s).`);
            setSeleccionados([]);
            setResultados([]);
            setQuery('');
            onAdded();
        } catch (err) {
            alert.error('Error', mensajeServidor(err) || 'No se pudieron agregar los egresados.');
        } finally { setWorking(false); }
    };

    const copiarDeGrupo = async () => {
        if (!grupoOrigen) { alert.warning('Sin grupo', 'Elige un grupo del que copiar.'); return; }
        setWorking(true);
        try {
            const ids = await GrupoService.getMemberIds(grupoOrigen);
            await GrupoService.addMembers(grupoId, ids);
            alert.success('Listo', `Se copiaron ${ids.length} miembro(s) del grupo seleccionado.`);
            setGrupoOrigen('');
            onAdded();
        } catch (err) {
            alert.error('Error', mensajeServidor(err) || 'No se pudieron copiar los miembros.');
        } finally { setWorking(false); }
    };

    const nombreCompleto = (e: Egresado) =>
        [e.nombre, e.primer_apellido, e.segundo_apellido].filter(Boolean).join(' ');

    const tab = (m: Modo, label: string) => (
        <button
            onClick={() => setModo(m)}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${modo === m ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
            {label}
        </button>
    );

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-base font-semibold text-gray-900 mb-3">Agregar miembros</h3>
            <div className="flex flex-wrap gap-2 mb-4">
                {tab('cohortes', 'Por periodo de egreso')}
                {tab('buscar', 'Buscar personas')}
                {tab('copiar', 'Copiar de otro grupo')}
            </div>

            {modo === 'cohortes' && (
                <div>
                    <div className="max-h-48 overflow-y-auto border border-gray-100 rounded-lg p-2 space-y-1">
                        {cohortes.length === 0 && <p className="text-sm text-gray-400 p-2">Cargando periodos…</p>}
                        {cohortes.map(c => (
                            <label key={c.value} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-gray-50 cursor-pointer">
                                <input type="checkbox" checked={cohortesSel.includes(c.value)} onChange={() => toggleCohorte(c.value)} />
                                <span className="text-sm text-gray-700">{nombrePeriodo(codigoPeriodo(c.value))}</span>
                            </label>
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-3">
                        <button onClick={agregarPorCohortes} disabled={working} className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50">
                            Agregar periodos seleccionados
                        </button>
                        <button onClick={agregarTodas} disabled={working} className="text-sm font-medium text-gray-500 hover:text-gray-800">
                            o agregar todos
                        </button>
                    </div>
                </div>
            )}

            {modo === 'buscar' && (
                <div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') buscar(); }}
                            placeholder="Nombre o matrícula…"
                            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none"
                        />
                        <button onClick={buscar} disabled={buscando} className="rounded-lg bg-gray-800 text-white px-4 py-2 text-sm font-medium hover:bg-gray-900 disabled:opacity-50">
                            {buscando ? 'Buscando…' : 'Buscar'}
                        </button>
                    </div>
                    <div className="max-h-48 overflow-y-auto border border-gray-100 rounded-lg mt-3 divide-y divide-gray-50">
                        {resultados.length === 0 && !buscando && <p className="text-sm text-gray-400 p-3">Sin resultados.</p>}
                        {resultados.map(e => (
                            <label key={e.id_egresado} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                                <input type="checkbox" checked={seleccionados.includes(e.id_egresado)} onChange={() => toggleSel(e.id_egresado)} />
                                <div className="min-w-0">
                                    <p className="text-sm text-gray-800 truncate">{nombreCompleto(e)}</p>
                                    <p className="text-xs text-gray-400">{e.matricula} · {e.programa_educativo}</p>
                                </div>
                            </label>
                        ))}
                    </div>
                    <button onClick={agregarSeleccionados} disabled={working || seleccionados.length === 0} className="mt-3 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50">
                        Agregar {seleccionados.length > 0 ? `(${seleccionados.length})` : ''}
                    </button>
                </div>
            )}

            {modo === 'copiar' && (
                <div className="flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[200px]">
                        <label className="block text-sm text-gray-600 mb-1">Grupo de origen</label>
                        <select value={grupoOrigen} onChange={(e) => setGrupoOrigen(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none">
                            <option value="">Selecciona un grupo…</option>
                            {grupos.filter(g => g.id !== grupoId).map(g => (
                                <option key={g.id} value={g.id}>{g.attributes.nombre || g.attributes.name || `Grupo ${g.id}`}</option>
                            ))}
                        </select>
                    </div>
                    <button onClick={copiarDeGrupo} disabled={working || !grupoOrigen} className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50">
                        Copiar miembros
                    </button>
                </div>
            )}
        </div>
    );
};
