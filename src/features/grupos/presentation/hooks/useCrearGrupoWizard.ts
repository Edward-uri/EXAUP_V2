import { useState, useEffect } from 'react';
import { GrupoService } from '../../data/GrupoService';
import { EgresadoService } from '../../data/EgresadoService';
import type { FiltrosImportacion, ProgramaEducativo, Cohorte, Egresado } from '../../domain/Egresado';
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
    const [cohortes, setCohortes] = useState<Cohorte[]>([]);
    // F12: se pueden elegir varias cohortes a la vez
    const [cohortesSel, setCohortesSel] = useState<number[]>([]);
    const toggleCohorte = (value: number) =>
        setCohortesSel(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);
    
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
            .then(setCohortes)
            .catch(console.error);
    }, []);

    const fetchPreview = async () => {
        setLoadingPreview(true);
        try {
            // F12: si hay varias cohortes, se consulta cada una y se unen los
            // resultados (sin duplicados) para la muestra, sumando los totales.
            if (cohortesSel.length > 0) {
                const porCohorte = await Promise.all(
                    cohortesSel.map(cohorte => EgresadoService.getEgresados({ ...filtros, cohorte }, 1, 20))
                );
                const total = porCohorte.reduce((s, r) => s + r.meta.total, 0);
                const vistos = new Set<number>();
                const muestra: Egresado[] = [];
                for (const r of porCohorte) {
                    for (const e of r.data) {
                        if (!vistos.has(e.id_egresado)) { vistos.add(e.id_egresado); muestra.push(e); }
                    }
                }
                setEgresadosPreview(muestra.slice(0, 20));
                setTotalMatches(total);
            } else {
                const response = await EgresadoService.getEgresados(filtros, 1, 20);
                setEgresadosPreview(response.data);
                setTotalMatches(response.meta.total);
            }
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
            const grupo = await GrupoService.create({
                data: {
                    type: 'grupos',
                    attributes: { nombre, descripcion }
                }
            });

            // F12: importar cada cohorte elegida (o el filtro simple si no hay cohortes)
            if (cohortesSel.length > 0) {
                for (const cohorte of cohortesSel) {
                    await GrupoService.importMembers(grupo.id, { ...filtros, cohorte });
                }
            } else {
                await GrupoService.importMembers(grupo.id, filtros);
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
        cohortes,
        cohortesSel, toggleCohorte,
        egresadosPreview,
        totalMatches,
        loadingPreview,
        submit,
        isSubmitting
    };
}