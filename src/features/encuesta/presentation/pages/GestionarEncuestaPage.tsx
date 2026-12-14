import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../../constants/routes';
import { EncuestaService } from '../../data/EncuestaService';
import { ParticipanteService, DistributionService } from '../../data/GestionEncuestaService';
import { TemplateService } from '../../../template/data/TemplateService';
import { AsignarGrupoModal } from '../components/AsignarGrupoModal';
import { ConfirmModal } from '../../../../shared/components/ConfirmModal';
import { generatePreviewHtml } from '../../../template/presentation/utils/templateUtils';
import { useAlert } from '../../../../shared/components/Alert';
import type { Encuesta } from '../../domain/Encuesta';
import type { Participante, ParticipantesMeta } from '../../domain/GestionEncuesta';
import {
    PageHeader,
    TabNavigation,
    PreviewTab,
    AsignarTab,
    ParticipantesTab,
    EnviarTab,
    type Tab
} from '../components/gestion';

/**
 * Página para gestionar una encuesta específica.
 * Permite ver vista previa, asignar grupos, gestionar participantes y enviar correos.
 */
export default function GestionarEncuestaPage() {
    const { id } = useParams<{ id: string }>();
    const alert = useAlert();
    const navigate = useNavigate();
    
    // Estado de la encuesta actual
    const [encuesta, setEncuesta] = useState<Encuesta | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<Tab>('preview');
    
    // Modal de asignación de grupos
    const [showAsignarModal, setShowAsignarModal] = useState(false);
    const [gruposKey, setGruposKey] = useState(0);
    
    // Estados para la lista de participantes
    const [participantes, setParticipantes] = useState<Participante[]>([]);
    const [participantesMeta, setParticipantesMeta] = useState<ParticipantesMeta | null>(null);
    const [loadingParticipantes, setLoadingParticipantes] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [participantesFilters, setParticipantesFilters] = useState({
        searchTerm: '',
        filterAcceso: 'activos' as 'todos' | 'activos' | 'revocados',
        filterEstado: 'all' as 'all' | 'pendiente' | 'contestada'
    });
    
    // Estados para el envío de correos
    const [sending, setSending] = useState(false);
    // Candado del modal de confirmación: un doble clic mandaba los correos dos veces
    const [confirmando, setConfirmando] = useState(false);
    const confirmandoRef = useRef(false);
    const [filtroEnvio, setFiltroEnvio] = useState<'pendientes' | 'todos'>('pendientes');
    const [currentTemplate, setCurrentTemplate] = useState<any>(null);

    // Confirmaciones
    const [confirmState, setConfirmState] = useState<
        | { type: 'revocar'; uuid: string }
        | { type: 'revocarTodos'; total: number }
        | { type: 'enviar'; filtro: 'pendientes' | 'todos' }
        | null
    >(null);

    useEffect(() => {
        if (id) {
            loadEncuesta();
        }
    }, [id]);

    useEffect(() => {
        if (id && activeTab === 'participantes') {
            loadParticipantes();
        }
    }, [id, activeTab, participantesFilters, currentPage]);

    useEffect(() => {
        if (encuesta && activeTab === 'enviar') {
            loadTemplateContent();
        }
    }, [encuesta, activeTab]);

    /**
     * Cargar los datos de la encuesta desde el servidor
     */
    const loadEncuesta = async () => {
        if (!id) return;
        setLoading(true);
        try {
            const data = await EncuestaService.getById(id, true);
            setEncuesta(data);
        } catch (error) {
            console.error('Error cargando encuesta:', error);
            alert.error('Error al cargar', 'No se pudo cargar la información de la encuesta');
        } finally {
            setLoading(false);
        }
    };

    /**
     * Cargar la plantilla de correo asociada a la encuesta
     */
    const loadTemplateContent = async () => {
        if (!encuesta) return;
        const templateId = encuesta.relationships?.['template-correo']?.data.id;
        if (!templateId) return;

        try {
            const template = await TemplateService.getById(templateId);
            setCurrentTemplate(template);
        } catch (error) {
            console.error('Error cargando template:', error);
            alert.error('Error', 'No se pudo cargar la plantilla de correo');
        }
    };


    const loadParticipantes = async () => {
        if (!id) return;
        setLoadingParticipantes(true);
        try {
            const params: any = {
                page: currentPage,
                limit: 20,
                filtro_acceso: participantesFilters.filterAcceso
            };
            
            if (participantesFilters.filterEstado !== 'all') {
                params.estado_respuesta = participantesFilters.filterEstado;
            }
            
            if (participantesFilters.searchTerm.trim()) {
                params.busqueda = participantesFilters.searchTerm;
            }
            
            const response = await ParticipanteService.getParticipantes(id, params);
            setParticipantes(response.data);
            setParticipantesMeta(response.meta);
        } catch (error) {
            console.error('Error cargando participantes:', error);
        } finally {
            setLoadingParticipantes(false);
        }
    };

    const handlePageChange = (newPage: number) => {
        setCurrentPage(newPage);
    };

    /**
     * Revocar el acceso de un participante a la encuesta
     */
    const handleRevocarParticipante = (uuid: string) => {
        if (!id) return;
        setConfirmState({ type: 'revocar', uuid });
    };
    // Nota 3: devolver a la encuesta a una persona quitada
    const handleRestaurarParticipante = async (uuid: string) => {
        if (!id) return;
        try {
            await ParticipanteService.restaurarParticipante(id, uuid);
            alert.success('Acceso restaurado', 'El participante volvió a la encuesta');
            loadParticipantes();
        } catch (error) {
            console.error('Error restaurando participante:', error);
            alert.error('Error', 'No se pudo restaurar el acceso');
        }
    };

    // Nota 3: devolver a todos los que se quitaron a mano
    const handleRestaurarTodos = async () => {
        if (!id) return;
        try {
            const n = await ParticipanteService.restaurarTodos(id);
            if (n === 0) {
                alert.info('Sin cambios', 'No hay participantes quitados a mano');
            } else {
                alert.success('Participantes restaurados', `Volvieron a la encuesta ${n} participantes`);
            }
            loadParticipantes();
        } catch (error) {
            console.error('Error restaurando participantes:', error);
            alert.error('Error', 'No se pudo restaurar a los participantes');
        }
    };

    const handleRevocarTodos = async () => {
        if (!id) return;
        try {
            const { meta } = await ParticipanteService.getParticipantes(id, { filtro_acceso: 'activos', page: 1, limit: 1 });
            if (!meta.total_records) {
                alert.error('Sin participantes', 'No hay participantes activos para quitar');
                return;
            }
            setConfirmState({ type: 'revocarTodos', total: meta.total_records });
        } catch (error) {
            console.error('Error contando participantes:', error);
            alert.error('Error', 'No se pudo consultar a los participantes');
        }
    };


    /**
     * Enviar correos electrónicos a los participantes de la encuesta
     */
    const executeEnviar = async (selectedFiltro: 'pendientes' | 'todos') => {
        if (!id || !encuesta) return;
        setSending(true);
        try {
            const templateId = encuesta.relationships?.['template-correo']?.data.id;
            if (!templateId) {
                alert.warning('Plantilla no encontrada', 'Esta encuesta no tiene plantilla de correo asignada');
                return;
            }

            const response = await DistributionService.dispatch({
                id_encuesta: parseInt(id),
                id_template: parseInt(templateId),
                filtro: selectedFiltro,
            });

            // Nota 4: si algún correo falla, se avisa en amarillo con cuántos fallaron
            const fallidos = response.data.failed_count ?? 0;
            const resumen = `${response.data.message} Participantes: ${response.data.total_participants}.`;
            if (fallidos > 0) {
                alert.warning('Envío con fallos', resumen);
            } else {
                alert.success('Envío completado', resumen);
            }

            // F10: al confirmar el envío, ir al panel de la encuesta
            navigate(ROUTES.ENCUESTAS_ANALYTICS(id));
        } catch (error) {
            console.error('Error enviando correos:', error);
            alert.error('Error en el envio', 'No se pudieron enviar los correos');
        } finally {
            setSending(false);
        }
    };

    const handleEnviar = () => {
        if (!id || !encuesta) return;
        setConfirmState({ type: 'enviar', filtro: filtroEnvio });
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!encuesta) return null;

    return (
        <div className="min-h-screen bg-slate-50 pb-20">
            <div className="max-w-7xl mx-auto pt-8 px-4 sm:px-6 lg:px-8">
                
                {/* Header */}
                <PageHeader encuesta={encuesta} />

                {/* Tabs */}
                <TabNavigation 
                    activeTab={activeTab} 
                    onTabChange={setActiveTab}
                />

                {/* Tab Content */}
                <div className="mt-6">
                    {activeTab === 'preview' && (
                        <PreviewTab encuesta={encuesta} />
                    )}

                    {activeTab === 'asignar' && (
                        <AsignarTab encuestaId={id!} refreshKey={gruposKey} onAsignarClick={() => setShowAsignarModal(true)} />
                    )}

                    {activeTab === 'participantes' && (
                        <ParticipantesTab
                            participantes={participantes}
                            participantesMeta={participantesMeta}
                            loading={loadingParticipantes}
                            onRevocar={handleRevocarParticipante}
                            onRevocarTodos={handleRevocarTodos}
                            onRestaurar={handleRestaurarParticipante}
                            onRestaurarTodos={handleRestaurarTodos}
                            onPageChange={handlePageChange}
                            onFiltersChange={setParticipantesFilters}
                        />
                    )}

                    {activeTab === 'enviar' && encuesta && (
                        <EnviarTab
                            filtroEnvio={filtroEnvio}
                            sending={sending}
                            currentTemplate={currentTemplate}
                            previewHtml={currentTemplate ? generatePreviewHtml(currentTemplate) : ''}
                            onFiltroChange={setFiltroEnvio}
                            onEnviar={handleEnviar}
                        />
                    )}
                </div>
            </div>

            {/* Modal */}
            <AsignarGrupoModal
                isOpen={showAsignarModal}
                onClose={() => setShowAsignarModal(false)}
                encuestaId={id!}
                onSuccess={() => {
                    setShowAsignarModal(false);
                    setGruposKey(k => k + 1);
                    if (activeTab === 'participantes') {
                        loadParticipantes();
                    }
                }}
            />

            {/* Confirmaciones universales */}
            <ConfirmModal
                isOpen={!!confirmState}
                title={
                    confirmState?.type === 'revocar'
                        ? 'Revocar acceso'
                        : confirmState?.type === 'revocarTodos'
                        ? 'Quitar a todos los participantes'
                        : 'Confirmar envío de correos'
                }
                message={
                    confirmState?.type === 'revocar'
                        ? '¿Estás seguro de revocar el acceso a este participante?'
                        : confirmState?.type === 'revocarTodos'
                        ? `Se quitará el acceso a ${confirmState.total} participantes activos. Sus respuestas no se borran. ¿Continuar?`
                        : confirmState?.type === 'enviar' && confirmState.filtro === 'pendientes'
                        ? '¿Enviar correos solo a participantes pendientes?'
                        : '¿Enviar correos a TODOS los participantes?'
                }
                variant={confirmState?.type === 'revocar' || confirmState?.type === 'revocarTodos' ? 'warning' : 'info'}
                onCancel={() => setConfirmState(null)}
                loading={confirmando}
                onConfirm={async () => {
                    if (!confirmState) return;
                    if (!id) return;
                    if (confirmandoRef.current) return;
                    confirmandoRef.current = true;
                    setConfirmando(true);
                    try {

                    if (confirmState.type === 'revocar') {
                        try {
                            await ParticipanteService.revocarParticipante(id, confirmState.uuid);
                            alert.success('Acceso revocado', 'El participante ya no puede acceder a la encuesta');
                            loadParticipantes();
                        } catch (error) {
                            console.error('Error revocando participante:', error);
                            alert.error('Error', 'No se pudo revocar el acceso');
                        } finally {
                            setConfirmState(null);
                        }
                    } else if (confirmState.type === 'revocarTodos') {
                        try {
                            const revocados = await ParticipanteService.revocarTodos(id);
                            alert.success('Participantes quitados', `Se quitó el acceso a ${revocados} participantes`);
                            loadParticipantes();
                        } catch (error) {
                            console.error('Error quitando participantes:', error);
                            alert.error('Error', 'No se pudo quitar a los participantes');
                        } finally {
                            setConfirmState(null);
                        }
                    } else if (confirmState.type === 'enviar') {
                        await executeEnviar(confirmState.filtro);
                        setConfirmState(null);
                    }
                    } finally {
                        confirmandoRef.current = false;
                        setConfirmando(false);
                    }
                }}
            />
        </div>
    );
}
