import { ExportarUsuariosButton } from '../components/ExportarUsuariosButton'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Button,
  Pagination,
  SearchInput,
  SelectField,
  Spinner,
} from '../components/ui'
import type { PerfilUsuario, Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import { getUsuarios, type UsuariosQuery } from '../services/usuarios'
import type { PaginatedResponse } from '../types/api'
import './UsuariosPage.css'

const PAGE_SIZES = [5, 10, 20, 50]

// Espera a que el usuario termine de escribir antes de buscar.
const SEARCH_DELAY_MS = 400

const COLUMNS = ['Nombre', 'Email', 'Perfil', 'Estado']

const PERFILES: { value: PerfilUsuario; label: string }[] = [
  { value: 'Alumno', label: 'Alumno' },
  { value: 'Profesor', label: 'Profesor' },
  { value: 'Administración', label: 'Administración' },
]

type Result =
  | { key: string; response: PaginatedResponse<Usuario> }
  | { key: string; error: string }

function queryKey(query: UsuariosQuery): string {
  return JSON.stringify(query)
}

export function UsuariosPage() {
  const navigate = useNavigate()

  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState<UsuariosQuery>({
    page: 1,
    limit: PAGE_SIZES[1],
    search: '',
    perfil: '',
  })
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const search = searchText.trim()

      setQuery((current) =>
        current.search === search ? current : { ...current, search, page: 1 },
      )
    }, SEARCH_DELAY_MS)

    return () => window.clearTimeout(timer)
  }, [searchText])

  useEffect(() => {
    const controller = new AbortController()
    const key = queryKey(query)

    getUsuarios(query, controller.signal)
      .then((response) => setResult({ key, response }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setResult({
          key,
          error:
            error instanceof ApiError
              ? error.message
              : 'No se pudo conectar con el servidor.',
        })
      })

    return () => controller.abort()
  }, [query])

  const loading = result === null || result.key !== queryKey(query)
  const response =
    !loading && result && 'response' in result ? result.response : null
  const error = !loading && result && 'error' in result ? result.error : null

  const usuarios = response?.data ?? []
  const meta = response?.meta
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const firstIndex = meta ? (meta.page - 1) * meta.limit : 0
  const from = usuarios.length === 0 ? 0 : firstIndex + 1
  const to = usuarios.length === 0 ? 0 : firstIndex + usuarios.length

  // El detalle se arma en TUP-222.
  function abrirDetalle(id: number) {
    navigate(`/usuarios/${id}`)
  }

  function renderBody() {
    if (loading) {
      return (
        <tr>
          <td colSpan={COLUMNS.length} className="table__message">
            <Spinner />
          </td>
        </tr>
      )
    }

    if (usuarios.length === 0) {
      return (
        <tr>
          <td colSpan={COLUMNS.length} className="table__message">
            No se encontraron usuarios.
          </td>
        </tr>
      )
    }

    return usuarios.map((usuario) => (
      <tr
        key={usuario.id}
        className="usuarios-row"
        tabIndex={0}
        onClick={() => abrirDetalle(usuario.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            abrirDetalle(usuario.id)
          }
        }}
      >
        <td>{usuario.nombre}</td>
        <td>{usuario.email}</td>
        <td>{usuario.perfil}</td>
        <td>
          <span
            className={
              usuario.activo
                ? 'usuario-estado usuario-estado--activo'
                : 'usuario-estado usuario-estado--inactivo'
            }
          >
            {usuario.activo ? 'Activo' : 'Inactivo'}
          </span>
        </td>
      </tr>
    ))
  }

  return (
    <section>
      <h1 className="page-title">Usuarios</h1>
      <p className="page-subtitle">
        Buscá por nombre, email o perfil y hacé click en un usuario para ver su
        detalle.
      </p>

      <div className="usuarios-actions">
        <Button onClick={() => navigate('/usuarios/nuevo')}>
          Nuevo usuario
        </Button>
        <ExportarUsuariosButton
          query={query}
          disabled={loading || Boolean(error)}
        />
      </div>

      <div className="usuarios-toolbar">
        <SearchInput
          label="Nombre o email"
          value={searchText}
          onChange={setSearchText}
          placeholder="Ej. Pérez o @gmail.com"
        />
        <SelectField
          name="perfil"
          label="Perfil"
          options={PERFILES}
          placeholder="Todos los perfiles"
          value={query.perfil}
          onChange={(event) =>
            setQuery((current) => ({
              ...current,
              perfil: event.target.value as '' | PerfilUsuario,
              page: 1,
            }))
          }
        />
      </div>

      {error ? (
        <Alert type="error">{error}</Alert>
      ) : (
        <div className="data-table">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{renderBody()}</tbody>
            </table>
          </div>

          {!loading && (
            <div className="table-footer">
              <label className="table-footer__size">
                Registros por página
                <select
                  value={query.limit}
                  onChange={(event) =>
                    setQuery((current) => ({
                      ...current,
                      limit: Number(event.target.value),
                      page: 1,
                    }))
                  }
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <span>
                Mostrando {from}–{to} de {meta?.total ?? 0}
              </span>

              <Pagination
                page={query.page}
                totalPages={totalPages}
                onPageChange={(page) =>
                  setQuery((current) => ({ ...current, page }))
                }
              />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
