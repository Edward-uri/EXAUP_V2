import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FormularioService } from '../../data/FormularioService';
import type { Pregunta } from '../../domain/Pregunta';
import { TipoPreguntaService } from '../../data/TipoPreguntaService';
import type { TipoPregunta } from '../../domain/TipoPregunta';

export const useFormularioBuilder = (formularioId?: string) => {
    const [tiposPregunta, setTiposPregunta] = useState<TipoPregunta[]>([]);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(false);
    const [formularioData, setFormularioData] = useState<{
        titulo: string;
        descripcion: string;
        preguntas: Pregunta[];
    } | null>(null);
    
    const navigate = useNavigate();

    // Cargar tipos al iniciar
    useEffect(() => {
        const loadTypes = async () => {
            try {
                const data = await TipoPreguntaService.getAll();
                setTiposPregunta(data);
            } catch (error) {
                console.error("Error cargando tipos:", error);
            }
        };
        loadTypes();
    }, []);

    // Cargar formulario existente si hay ID (modo edición)
    const loadFormulario = useCallback(async (id: string) => {
        setLoading(true);
        try {
            const [formData, preguntasData] = await Promise.all([
                FormularioService.getById(id),
                FormularioService.getPreguntas(id)
            ]);

            // Mapear preguntas del API al formato de UI (incluyendo IDs de opciones)
            const preguntasUI: Pregunta[] = preguntasData
                .sort((a, b) => a.attributes.orden_en_formulario - b.attributes.orden_en_formulario)
                .map(p => ({
                    id: p.id,
                    texto: p.attributes.texto_pregunta,
                    tipoId: p.relationships.tipo_pregunta.data.id,
                    es_requerida: p.attributes.es_obligatoria === 1,
                    opciones: p.relationships.opciones?.map(op => ({
                        id: op.id,
                        texto: op.texto_opcion,
                        etiqueta: op.etiqueta
                    })) || []
                }));

            setFormularioData({
                titulo: formData.attributes.titulo,
                descripcion: formData.attributes.descripcion || '',
                preguntas: preguntasUI.length > 0 ? preguntasUI : [
                    { id: '1', texto: '', tipoId: '', es_requerida: false, opciones: [] }
                ]
            });
        } catch (error) {
            console.error("Error cargando formulario:", error);
            throw error;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (formularioId) {
            loadFormulario(formularioId);
        }
    }, [formularioId, loadFormulario]);

    // Helper: ¿este tipo de pregunta requiere opciones? (opción múltiple / casillas)
    const requiereOpciones = (tipoId: string | number) => {
        const nombre = tiposPregunta.find(t => String(t.id) === String(tipoId))?.nombre.toLowerCase() || '';
        return nombre.includes('múltiple') || nombre.includes('multiple')
            || nombre.includes('casilla') || nombre.includes('check');
    };

    // Construye el payload de preguntas para el backend.
    // Fix F2: solo se envían opciones (con texto) en las preguntas que las
    // requieren; las preguntas abiertas van sin opciones, así el backend no las
    // rechaza con un 400 por una opción "fantasma".
    const construirPreguntasPayload = (preguntasUI: Pregunta[]) =>
        preguntasUI.map((pUI) => ({
            texto_pregunta: pUI.texto || "Pregunta sin título",
            id_tipo_pregunta: Number(pUI.tipoId),
            es_obligatoria: pUI.es_requerida,
            opciones: requiereOpciones(pUI.tipoId)
                ? (pUI.opciones || [])
                    .filter((o) => o.texto && o.texto.trim() !== '')
                    .map((opcion, j) => ({
                        texto_opcion: opcion.texto,
                        etiqueta: String.fromCharCode(65 + j),
                    }))
                : [],
        }));

    // FUNCIÓN: Crear formulario nuevo
    const saveFormularioCompleto = async (titulo: string, descripcion: string, preguntasUI: Pregunta[]) => {
        setSaving(true);
        try {
            // Fix B1: se envía el formulario completo a un único endpoint
            // transaccional. El backend guarda título, preguntas y opciones
            // juntos y asigna el orden; si algo falla no queda nada a medias y
            // el usuario puede reintentar sin chocar con el título duplicado.
            await FormularioService.createCompleto(titulo, descripcion, construirPreguntasPayload(preguntasUI));
            navigate('/formularios');
        } catch (error) {
            console.error("Error crítico guardando formulario:", error);
            throw error;
        } finally {
            setSaving(false);
        }
    };

    // FUNCIÓN: Actualizar formulario existente
    // Fix B1/F2 (actualizar): ahora usa un único endpoint transaccional, igual
    // que la creación. Antes se hacían muchas llamadas sueltas (actualizar
    // metadatos, crear/borrar preguntas, crear/actualizar/borrar opciones) y, si
    // una fallaba a media ejecución, el formulario quedaba a medias.
    const updateFormulario = async (id: string, titulo: string, descripcion: string, preguntasUI: Pregunta[]) => {
        setSaving(true);
        try {
            await FormularioService.updateCompleto(id, titulo, descripcion, construirPreguntasPayload(preguntasUI));
            navigate('/formularios');
        } catch (error) {
            console.error("Error actualizando formulario:", error);
            throw error;
        } finally {
            setSaving(false);
        }
    };

    return {
        tiposPregunta,
        saveFormularioCompleto,
        updateFormulario,
        saving,
        loading,
        formularioData
    };
};