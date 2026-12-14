import { useState, useEffect } from 'react';
import { GrupoService } from '../../data/GrupoService';
import { EgresadoService } from '../../data/EgresadoService';
import { codigoPeriodo, type FiltrosImportacion, type ProgramaEducativo, type Cohorte, type Egresado, type TipoPeriodo } from '../../domain/Egresado';
import { useAlert } from '../../../../shared/components/Alert';

export function useCrearGrupoWizard() {
    const [step, setStep] = useState(1);
    const alert = useAlert();
    
    // Step 1: Info Básica
    const [nombre, setNombre] = useState('');
    const [descripcion, setDescripcion] = useState('');
    
    // Step 2: Filtros
    const [filtros, setFiltros] = useState<FiltrosImportacion>({});
    const [programas, setProgramas] = useState<ProgramaEducativo[]>([]);
    // Periodo de egreso usa /egresado/cohortes (filtro `cohorte`); periodo de ingreso, el endpoint nuevo.
    const [periodosEgreso, setPeriodosEgreso] = useState<Cohorte[]>([]);
    const [periodosIngreso, setPeriodosIngreso] = useState<Cohorte[]>([]);
    const [ingresoNoDisponible, setIngresoNoDisponible] = useState(false);
    const [cargandoIngreso, setCargandoIngreso] = useState(false);
    // Solo un tipo de periodo a la vez; al cambiar de tipo se limpia la selección.
    const [tipoPeriodo, setTipo] = useState<TipoPeriodo>('egreso');
    const [periodosSel, setPeriodosSel] = useState<number[]>([]);
    const periodos = tipoPeriodo === 'egreso' ? periodosEgreso : periodosIngreso;
    const setTipoPeriodo = (tipo: TipoPeriodo) => {
        if (tipo !== tipoPeriodo) { setTipo(tipo); setPeriodosSel([]); }
    };
    const togglePeriodo = (value: number) =>
        setPeriodosSel(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);
    const todosSeleccionados = periodos.length > 0 && periodosSel.length === periodos.length;
    const toggleTodos = () => setPeriodosSel(todosSeleccionados ? [] : periodos.map(p => p.value));

    // El endpoint de cohorte de ingreso exige programa.
    const faltaProgramaIngreso = tipoPeriodo === 'ingreso' && !filtros.id_programa_educativo;

    // Un filtro por periodo elegido, con el parámetro que toca según el tipo.
    // La importación no tiene variante por cohorte; prefijo_matricula da el mismo resultado.
    const filtrosPorPeriodo = (): FiltrosImportacion[] => {
        if (faltaProgramaIngreso) throw new Error('Elige un programa educativo para filtrar por periodo de ingreso.');
        if (periodosSel.length === 0) return [filtros];
        return periodosSel.map(v =>
            tipoPeriodo === 'egreso' ? { ...filtros, cohorte: v } : { ...filtros, prefijo_matricula: codigoPeriodo(v) }
        );
    };

    // Step 3: Preview
    const [egresadosPreview, setEgresadosPreview] = useState<Egresado[]>([]);
    const [totalMatches, setTotalMatches] = useState(0);
    const [loadingPreview, setLoadingPreview] = useState(false);
    
    // Step 4: Status
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        EgresadoService.getProgramasEducativos()
            .then(setProgramas)
            .catch(console.error);
        EgresadoService.getCohortes()
            .then(setPeriodosEgreso)
            .catch(console.error);
    }, []);

    // Los periodos de ingreso dependen del programa; al cambiarlo se recarga la lista y se limpia lo marcado.
    const idPrograma = filtros.id_programa_educativo;
    useEffect(() => {
        let vigente = true;
        setPeriodosIngreso([]);
        setIngresoNoDisponible(false);
        if (tipoPeriodo === 'ingreso') setPeriodosSel([]);
        // Sin programa no se pide: el endpoint lo exige y respondería 400.
        if (!idPrograma) { setCargandoIngreso(false); return; }
        setCargandoIngreso(true);
        EgresadoService.getPeriodosIngreso(idPrograma)
            .then(lista => { if (vigente) setPeriodosIngreso(lista); })
            .catch(() => { if (vigente) setIngresoNoDisponible(true); })
            .finally(() => { if (vigente) setCargandoIngreso(false); });
        return () => { vigente = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- solo debe recargar al cambiar de programa
    }, [idPrograma]);

    const fetchPreview = async () => {
        setLoadingPreview(true);
        try {
            // F12: con varios periodos se consulta cada uno y se unen los
            // resultados (sin duplicados) para la muestra, sumando los totales.
            const porPeriodo = await Promise.all(
                filtrosPorPeriodo().map(f =>
                    tipoPeriodo === 'ingreso' && f.prefijo_matricula && f.id_programa_educativo
                        ? EgresadoService.getEgresadosPorCohorteIngreso(f.id_programa_educativo, f.prefijo_matricula, 1, 20)
                        : EgresadoService.getEgresados(f, 1, 20)
                )
            );
            const total = porPeriodo.reduce((s, r) => s + r.meta.total, 0);
            const vistos = new Set<number>();
            const muestra: Egresado[] = [];
            for (const r of porPeriodo) {
                for (const e of r.data) {
                    if (!vistos.has(e.id_egresado)) { vistos.add(e.id_egresado); muestra.push(e); }
                }
            }
            setEgresadosPreview(muestra.slice(0, 20));
            setTotalMatches(total);
        } catch (error) {
            console.error('Error fetching preview:', error);
            alert.error('Error', 'No se pudieron cargar los egresados');
        } finally {
            setLoadingPreview(false);
        }
    };

    const nextStep = () => {
        if (step === 2) {
            fetchPreview();
        }
        setStep(s => s + 1);
    };
    
    const prevStep = () => setStep(s => s - 1);

    const submit = async () => {
        setIsSubmitting(true);
        try {
            const porPeriodo = filtrosPorPeriodo(); // valida antes de crear el grupo
            const grupo = await GrupoService.create({
                data: {
                    type: 'grupos',
                    attributes: { nombre, descripcion }
                }
            });

            // F12: importar cada periodo elegido (o el filtro simple si no hay periodos)
            for (const f of porPeriodo) {
                await GrupoService.importMembers(grupo.id, f);
            }
            alert.success('Éxito', 'Grupo creado e importación completada');
            return true;
        } catch (error) {
            console.error('Error en creación/importación:', error);
            alert.error('Error', 'Hubo un problema al crear el grupo o importar miembros');
            return false;
        } finally {
            setIsSubmitting(false);
        }
    };

    return {
        step,
        nextStep,
        prevStep,
        nombre, setNombre,
        descripcion, setDescripcion,
        filtros, setFiltros,
        programas,
        tipoPeriodo, setTipoPeriodo, faltaProgramaIngreso,
        periodos, ingresoNoDisponible, cargandoIngreso,
        periodosSel, togglePeriodo,
        todosSeleccionados, toggleTodos,
        egresadosPreview,
        totalMatches,
        loadingPreview,
        submit,
        isSubmitting
    };
}