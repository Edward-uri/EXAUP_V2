export interface Egresado {
    id_egresado: number;
    nombre: string;
    primer_apellido: string;
    segundo_apellido: string;
    matricula: string;
    curp: string;
    email: string;
    imagen_egresado: string;
    fecha_nacimiento: string;
    is_active: boolean;
    id_programa_educativo: number;
    programa_educativo: string;
    id_periodo: number;
}

export interface ProgramaEducativo {
    id_programa_educativo: number;
    nombre: string;
}

export interface Cohorte {
    value: number;
    label: string;
    cohorte: string;
    periodo_id: number;
    name_period: string | null;
}

export interface FiltrosImportacion {
    id_programa_educativo?: number;
    id_periodo_egreso?: number;
    cohorte?: number; // periodo de egreso
    prefijo_matricula?: string; // periodo de ingreso: los 3 primeros dígitos de la matrícula (213)
    busqueda?: string; // F12: búsqueda libre por nombre/matrícula
}

export type TipoPeriodo = 'ingreso' | 'egreso';

const CUATRIMESTRES = ['Enero – Abril', 'Mayo – Agosto', 'Septiembre – Diciembre'];

// El código de periodo es AAC: año (2 dígitos) + cuatrimestre 1-3, p. ej. 253 = Septiembre – Diciembre 2025.
// Sirve igual para egreso y para ingreso (los 3 primeros dígitos de la matrícula).
// Como número pierde el cero inicial (53 -> "053").
export const codigoPeriodo = (valor: number) => String(valor).padStart(3, '0');

export function nombrePeriodo(codigo: string | number): string {
    const m = /^(\d{2})([123])$/.exec(String(codigo).trim());
    return m ? `${CUATRIMESTRES[Number(m[2]) - 1]} 20${m[1]}` : String(codigo);
}
