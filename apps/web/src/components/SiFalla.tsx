import { Component, type ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Si una pantalla cargada aparte no llega (red, o un archivo viejo en caché justo después de publicar) o falla al dibujarse,
 * se ve qué pasó y un botón para recargar, nunca una pantalla vacía.
 */
export class SiFalla extends Component<{ que: string; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { error: (e instanceof Error ? e.message : String(e)).slice(0, 200) }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="tarjeta si-falla" role="alert">
        <p><Icono nombre="alerta" tam={20} /> <strong>No se pudo abrir {this.props.que}.</strong></p>
        <p className="texto-suave">Qué pasó: {this.state.error}. Suele arreglarse al recargar la página; si sigue, revisa la conexión.</p>
        <button type="button" className="boton boton--principal" onClick={() => location.reload()}>Recargar</button>
      </div>
    );
  }
}
