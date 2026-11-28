import { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, XMarkIcon, PlusIcon } from '@heroicons/react/24/outline';
import { PreguntaService, type PreguntaImportable } from '../../data/PreguntaService';
import { tipoPreguntaLabel } from '../../domain/tipoPreguntaLabels';

interface ImportarPreguntasModalProps {
    isOpen: boolean;
    onClose: () => void;
    onImport: (pregunta: PreguntaImportable) => void;
    // Textos de las preguntas ya presentes en el formulario, para no duplicar.
    textosExistentes: string[];
}

// Fix F5: ventana para buscar preguntas existentes e importarlas al formulario.
export const ImportarPreguntasModal = ({ isOpen, onClose, onImport, textosExistentes }: ImportarPreguntasModalProps) => {
    const [preguntas, setPreguntas] = useState<PreguntaImportable[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        let activo = true;
        setLoading(true);
        setError(null);
        PreguntaService.getAllConOpciones()
            .then(data => { if (activo) setPreguntas(data); })
            .catch(() => { if (activo) setError('No se pudieron cargar las preguntas.'); })
            .finally(() => { if (activo) setLoading(false); });
        return () => { activo = false; };
    }, [isOpen]);

    const existentes = useMemo(
        () => new Set(textosExistentes.map(t => t.trim().toLowerCase())),
        [textosExistentes]
    );

    const filtradas = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return preguntas;
        return preguntas.filter(p => p.texto.toLowerCase().includes(q));
    }, [preguntas, query]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
            <div
                className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900">Importar preguntas</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
                        <XMarkIcon className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-6 py-3 border-b border-gray-100">
                    <div className="relative">
                        <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Buscar una pregunta por su texto…"
                            className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none"
                            autoFocus
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-3">
                    {loading && <p className="text-sm text-gray-500 py-6 text-center">Cargando preguntas…</p>}
                    {error && <p className="text-sm text-red-600 py-6 text-center">{error}</p>}
                    {!loading && !error && filtradas.length === 0 && (
                        <p className="text-sm text-gray-500 py-6 text-center">No hay preguntas que coincidan.</p>
                    )}
                    <ul className="space-y-2">
                        {filtradas.map((p) => {
                            const yaEsta = existentes.has(p.texto.trim().toLowerCase());
                            return (
                                <li key={p.id} className="flex items-start justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2.5 hover:bg-gray-50">
                                    <div className="min-w-0">
                                        <p className="text-sm text-gray-800 truncate">
                                            {p.texto || <span className="italic text-gray-400">(sin texto)</span>}
                                        </p>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            {tipoPreguntaLabel(p.tipoNombre)}{p.opciones.length > 0 ? ` · ${p.opciones.length} opciones` : ''}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => onImport(p)}
                                        disabled={yaEsta}
                                        className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${yaEsta ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                                        title={yaEsta ? 'Ya está en el formulario' : 'Agregar al formulario'}
                                    >
                                        <PlusIcon className="w-4 h-4" />
                                        {yaEsta ? 'Agregada' : 'Agregar'}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div className="px-6 py-3 border-t border-gray-100 flex justify-end">
                    <button onClick={onClose} className="text-sm font-medium text-gray-600 hover:text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-100">
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
};
