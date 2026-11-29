// cypress/e2e/gestionEstadoOrden.cy.js

const ESTADOS_ORDEN = [
  { id_estado_de_servicio: 1, nombre_estado: 'ASIGNADA' },
  { id_estado_de_servicio: 2, nombre_estado: 'EN PROCESO' },
  { id_estado_de_servicio: 3, nombre_estado: 'FINALIZADA' },
];

const RUTA_PANEL = '/panel/est-ord';

describe('RF - Gestión de estados de orden de servicio (UI con escrituras simuladas)', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/estado_de_orden_de_servicio/listar', { body: ESTADOS_ORDEN }).as('listar');
    cy.intercept('GET', '**/api/pre_revision/pendientes-orden', { body: [] });
    cy.intercept('GET', '**/api/notificaciones/pendientes-admin', { body: [] });
    cy.entrar('Administrador', RUTA_PANEL);
    cy.wait('@listar');
  });

  const abrirNuevo = () => {
    cy.contains('button', 'Agregar Estado').click();
    cy.get('input[name="nombre_estado"]').should('be.visible');
  };

  const editarEstado = (nombre) => {
    cy.contains('tr', nombre).find('.rs-btn-edit').click();
    cy.get('input[name="nombre_estado"]').should('have.value', nombre);
  };

  it('CP-EST-001: Listado completo con ID, nombre del estado y acciones', () => {
    cy.get('table.rs-table tbody tr').should('have.length', 3);
    ['ID', 'Nombre del estado', 'Acciones'].forEach((h) => cy.contains('th', h).should('be.visible'));
    cy.contains('tr', 'ASIGNADA').should('be.visible');
    cy.contains('tr', 'EN PROCESO').should('be.visible');
  });

  it('CP-EST-002: Búsqueda por nombre de estado', () => {
    cy.get('.rs-search-input').type('EN PROCESO');
    cy.get('table.rs-table tbody tr').should('have.length', 1).and('contain', 'EN PROCESO');
  });

  it('CP-EST-003: Consulta sin resultados', () => {
    cy.get('.rs-search-input').type('inexistente_zzz');
    cy.contains('No se encontraron estados.').should('be.visible');
  });

  it('CP-EST-004: Técnico y Cliente no acceden al módulo de estados de orden', () => {
    ['Técnico', 'Cliente'].forEach((rol) => {
      cy.entrar(rol, RUTA_PANEL);
      cy.location('pathname').should('not.eq', RUTA_PANEL);
    });
  });

  it('CP-EST-005: Registro exitoso de estado de orden', () => {
    cy.intercept('POST', '**/api/estado_de_orden_de_servicio/crear', {
      statusCode: 201,
      body: { message: 'Registo de estado orden creado correctamente' },
    }).as('crear');

    abrirNuevo();
    cy.get('input[name="nombre_estado"]').type('ESTADO QA');
    cy.contains('button.btn-primary', 'Guardar').click();

    cy.wait('@crear').its('request.body').should((b) => {
      expect(b.nombre_estado).to.eq('ESTADO QA');
    });
  });

  it('CP-EST-006: Actualización exitosa de estado de orden', () => {
    cy.intercept('PUT', '**/api/estado_de_orden_de_servicio/modificar/1', {
      statusCode: 200,
      body: { message: 'Registro de estado orden actualizado correctamente' },
    }).as('modificar');

    editarEstado('ASIGNADA');
    cy.get('input[name="nombre_estado"]').clear().type('ASIGNADA MODIFICADA');
    cy.contains('button.btn-primary', 'Actualizar').click();

    cy.wait('@modificar').its('request.body').should((b) => {
      expect(b.nombre_estado).to.eq('ASIGNADA MODIFICADA');
    });
  });

  it('CP-EST-007: Eliminación de estado de orden confirmando en el modal', () => {
    cy.intercept('DELETE', '**/api/estado_de_orden_de_servicio/eliminar/1', {
      statusCode: 200,
      body: { message: 'Registro de estado orden eliminado' },
    }).as('eliminar');

    cy.contains('tr', 'ASIGNADA').find('.rs-btn-delete').click();
    cy.contains('¿Eliminar este estado de orden?').should('be.visible');
    cy.contains('button', 'Sí, eliminar').click();

    cy.wait('@eliminar').its('response.statusCode').should('eq', 200);
    cy.contains('Estado de orden eliminado con éxito.').should('be.visible');
  });

  it('CP-EST-008: Cancelar confirmación no elimina el estado de orden', () => {
    cy.intercept('DELETE', '**/api/estado_de_orden_de_servicio/eliminar/**').as('eliminar');

    cy.contains('tr', 'ASIGNADA').find('.rs-btn-delete').click();
    cy.contains('¿Eliminar este estado de orden?').should('be.visible');
    cy.contains('button', 'Cancelar').click();

    cy.get('@eliminar.all').should('have.length', 0);
    cy.contains('tr', 'ASIGNADA').should('be.visible');
  });
});

describe('RF - API de estados de orden de servicio (validaciones y respuestas reales, sin escrituras)', () => {
  const BASE = '/api/estado_de_orden_de_servicio';

  it('CP-EST-009: Listado de estados de orden (200)', () => {
    cy.peticion('GET', `${BASE}/listar`, 'Administrador').then((r) => {
      expect(r.status).to.eq(200);
      expect(r.body).to.be.an('array');
    });
  });

  it('CP-EST-010: Campos obligatorios vacíos al crear son rechazados (400)', () => {
    cy.peticion('POST', `${BASE}/crear`, 'Administrador', {}).then((r) => {
      expect(r.status).to.eq(400);
      expect(r.body.message).to.eq('Todos los campos son obligatorios');
    });
  });

  it('CP-EST-011: Consultar, actualizar o eliminar registro inexistente retorna 404', () => {
    cy.peticion('GET', `${BASE}/consultar/999999`, 'Administrador').then((r) => {
      expect(r.status).to.eq(404);
      expect(r.body.message).to.eq('Estados de orden no encontrados');
    });

    cy.peticion('PUT', `${BASE}/modificar/999999`, 'Administrador', { nombre_estado: 'NO_EXISTE' }).then((r) => {
      expect(r.status).to.eq(404);
      expect(r.body.message).to.eq('Registro de estado orden no encontrado');
    });

    cy.peticion('DELETE', `${BASE}/eliminar/999999`, 'Administrador').then((r) => {
      expect(r.status).to.eq(404);
      expect(r.body.message).to.eq('Registro de estado orden no encontrado');
    });
  });
});