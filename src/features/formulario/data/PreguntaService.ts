import { apiClient } from "../../../core/api.config";

export interface OpcionResponse {
    id: string;
    texto: string;
    etiqueta: string;
}

// Fix F5: forma simple de una pregunta existente para importarla a un formulario.
export interface PreguntaImportable {
    id: string;
    texto: string;
    tipoId: string;
    tipoNombre: string;
    es_obligatoria: boolean;
    opciones: { texto: string; etiqueta?: string }[];
}

export const PreguntaService = {
    create: async (texto: string, tipoId: string, esObligatoria: boolean): Promise<string> => {
        const payload = {
            data: {
                type: "preguntas",
                attributes: {
                    texto_pregunta: texto,
                    es_obligatoria: esObligatoria
                },
                relationships: {
                    "tipo-pregunta": {
                        data: { 
                            type: "tipos-pregunta", 
                            id: tipoId 
                        }
                    }
                }
            }
        };
        const { data } = await apiClient.post('/pregunta', payload);
        return data.data.id;
    },

    // Actualizar pregunta existente
    update: async (id: string, texto: string, tipoId: string, esObligatoria: boolean): Promise<void> => {
        const payload = {
            data: {
                type: "preguntas",
                attributes: {
                    texto_pregunta: texto,
                    es_obligatoria: esObligatoria
                },
                relationships: {
                    "tipo-pregunta": {
                        data: { 
                            type: "tipos-pregunta", 
                            id: tipoId 
                        }
                    }
                }
            }
        };
        await apiClient.patch(`/pregunta/${id}`, payload);
    },

    asociarAFormulario: async (formularioId: string, preguntaId: string, orden: number) => {
        const payload = {
            data: { id: preguntaId, type: "preguntas" },
            meta: { orden }
        };
        await apiClient.post(`/formulario/${formularioId}/preguntas`, payload);
    },

    createOpcion: async (preguntaId: string, texto: string, etiqueta: string): Promise<string> => {
        const payload = {
            data: {
                type: "opcion-pregunta",
                attributes: {
                    "texto-opcion": texto,
                    etiqueta: etiqueta
                },
                relationships: {
                    pregunta: {
                        data: { type: "pregunta", id: preguntaId }
                    }
                }
            }
        };
        const { data } = await apiClient.post('/opcion-pregunta', payload);
        return data.data.id;
    },

    // Actualizar opción existente
    updateOpcion: async (id: string, texto: string, etiqueta: string, preguntaId: string): Promise<void> => {
        const payload = {
            data: {
                type: "opcion-pregunta",
                attributes: {
                    "texto-opcion": texto,
                    etiqueta: etiqueta
                },
                relationships: {
                    pregunta: {
                        data: { type: "pregunta", id: preguntaId }
                    }
                }
            }
        };
        await apiClient.patch(`/opcion-pregunta/${id}`, payload);
    },

    // Eliminar opción
    deleteOpcion: async (id: string): Promise<void> => {
        await apiClient.delete(`/opcion-pregunta/${id}`);
    },

    // Fix F5: lista todas las preguntas existentes con sus opciones, para poder
    // importarlas a un formulario (la búsqueda se hace en el cliente).
    getAllConOpciones: async (): Promise<PreguntaImportable[]> => {
        const { data } = await apiClient.get<any>('/pregunta/con-opciones');
        const items = Array.isArray(data?.data) ? data.data : [];
        return items.map((q: any) => ({
            id: String(q.id),
            texto: q.attributes?.texto_pregunta ?? '',
            tipoId: String(q.relationships?.['tipo-pregunta']?.data?.id ?? ''),
            tipoNombre: q.relationships?.['tipo-pregunta']?.data?.nombre ?? '',
            es_obligatoria: q.attributes?.es_obligatoria === 1 || q.attributes?.es_obligatoria === true,
            opciones: (q.included?.opciones ?? []).map((o: any) => ({
                texto: o.attributes?.texto_opcion ?? '',
                etiqueta: o.attributes?.etiqueta ?? undefined,
            })),
        }));
    }
};