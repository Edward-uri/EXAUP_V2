import { createBrowserRouter } from "react-router-dom";

import DashboardLayout from "../shared/layout/Layout";
import EgresadoLayout from "../shared/layout/EgresadoLayout";
import RequireFuncionalidad from "../shared/layout/RequireFuncionalidad";
import EgresadoHomePage from "../features/egresado/presentation/pages/EgresadoHomePage";
import MisEncuestasPage from "../features/egresado/presentation/pages/MisEncuestasPage";
import CrearFormularioPage from "../features/formulario/presentation/pages/CrearFomularioPage";
import FormulariosPage from "../features/formulario/presentation/pages/FormulariosPage";
import PreviewFormularioPage from "../features/formulario/presentation/pages/PreviewFormularioPage";
import CrearEncuestaPage from "../features/encuesta/presentation/pages/CrearEncuestaPage";
import EncuestasPage from "../features/encuesta/presentation/pages/EncuestasPage";
import GestionarEncuestaPage from "../features/encuesta/presentation/pages/GestionarEncuestaPage";
import AnalyticsPage from "../features/metricas/presentation/pages/AnalyticsPage";
import OrgulloUpPage from "../features/orgulloUP/presentation/pages/OrgulloUpPage";
import { UsuariosPage } from "../features/usuarios/presentation/pages/UsuariosPage";
import { SincronizacionPage } from "../features/sincronizacion/presentation/pages/SincronizacionPage";
import ActualizarEgresadoPage from "../features/formularioActualizarEgresado/presentation/pages/ActualizarEgresadoPage";
import ResponderEncuestaPage from "../features/encuesta/presentation/pages/ResponderEncuestaPage";
import { ROUTES } from "../constants/routes";
import HomePage from "../features/home/presentation/pages/Home";
import LoginPage from "../features/login/presentation/pages/LoginPage";
import AcercaDePage from "../features/landing/presentation/pages/AcercaDePage";
import CursosTalleresPage from "../features/landing/presentation/pages/CursosPage";
import GruposPage from "../features/grupos/presentation/pages/GruposPage";
import CrearGrupoWizard from "../features/grupos/presentation/pages/CrearGrupoWizard";
import EditarGrupoPage from "../features/grupos/presentation/pages/EditarGrupoPage";
import AutomaticEventsPage from "../features/automaticEvents/presentation/pages/AutomaticEventsPage";
import EventFormPage from "../features/automaticEvents/presentation/pages/EventFormPage";
import EventHistoryPage from "../features/automaticEvents/presentation/pages/EventHistoryPage";

export const router = createBrowserRouter([
  {
    path: ROUTES.LOGIN,
    element: <LoginPage />,
  },
  // Ruta aislada para ver la página sin el layout principal
  {
    path: "/actualizar-egresado",
    element: <ActualizarEgresadoPage />
  },
  // Ruta pública corta usada en correos
  {
    path: "/survey/:uuid",
    element: <ResponderEncuestaPage />
  },
  {
    path: "/encuestas/responder/:uuid",
    element: <ResponderEncuestaPage />
  },
  // Ruta aislada para Acerca de
  {
    path: ROUTES.ACERCA_DE,
    element: <AcercaDePage />
  },
  // Ruta aislada para Cursos
  {
    path: ROUTES.CURSOS,
    element: <CursosTalleresPage />
  },
  {
    path: "/egresado",
    element: <EgresadoLayout />,
    children: [
      {
        path: "home",
        element: <EgresadoHomePage />
      },
      {
        path: "encuestas",
        element: <MisEncuestasPage />
      }
    ]
  },
  {
    path: "/",
    element: <DashboardLayout />,
    children: [
      {
        path: "home",
        element: <HomePage />
      },
      {
        element: <RequireFuncionalidad funcionalidad="encuestas" />,
        children: [
          { path: ROUTES.ENCUESTAS, element: <EncuestasPage /> },
          { path: ROUTES.ENCUESTAS_CREAR, element: <CrearEncuestaPage /> },
          { path: "encuestas/:id/gestionar", element: <GestionarEncuestaPage /> },
          { path: "encuestas/:id/analytics", element: <AnalyticsPage /> },
        ]
      },
      {
        element: <RequireFuncionalidad funcionalidad="formularios" />,
        children: [
          { path: ROUTES.FORMULARIOS, element: <FormulariosPage /> },
          { path: ROUTES.FORMULARIOS_CREAR, element: <CrearFormularioPage /> },
          { path: "formularios/editar/:id", element: <CrearFormularioPage /> },
          { path: "formularios/preview/:id", element: <PreviewFormularioPage /> },
        ]
      },
      {
        element: <RequireFuncionalidad funcionalidad="orgulloUp" />,
        children: [
          { path: ROUTES.ORGULLO_UP, element: <OrgulloUpPage /> },
        ]
      },
      {
        element: <RequireFuncionalidad funcionalidad="usuarios" />,
        children: [
          { path: ROUTES.USUARIOS, element: <UsuariosPage /> },
        ]
      },
      {
        element: <RequireFuncionalidad funcionalidad="sincronizacion" />,
        children: [
          { path: ROUTES.SINCRONIZACION, element: <SincronizacionPage /> },
        ]
      },
      {
        element: <RequireFuncionalidad funcionalidad="grupos" />,
        children: [
          { path: ROUTES.GRUPOS, element: <GruposPage /> },
          { path: ROUTES.GRUPOS_CREAR, element: <CrearGrupoWizard /> },
          { path: "grupos/editar/:id", element: <EditarGrupoPage /> },
        ]
      },
      {
        element: <RequireFuncionalidad funcionalidad="eventosAutomaticos" />,
        children: [
          { path: ROUTES.EVENTOS_AUTOMATICOS, element: <AutomaticEventsPage /> },
          { path: ROUTES.EVENTOS_AUTOMATICOS_CREAR, element: <EventFormPage /> },
          { path: "eventos-automaticos/editar/:id", element: <EventFormPage /> },
          { path: "eventos-automaticos/historial/:id", element: <EventHistoryPage /> },
        ]
      },
    ]
  }
]);