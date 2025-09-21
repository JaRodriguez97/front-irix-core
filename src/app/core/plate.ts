import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';

export interface PlacasRequest {
  placas: string[];
}

@Injectable({
  providedIn: 'root',
})
export class PlateService {
  private readonly apiUrl = environment.backend + "placas/";

  constructor(private http: HttpClient) {}

  /**
   * Envía un array de placas al backend
   * @param placas Array de placas detectadas
   * @returns Observable con la respuesta del servidor
   */
  enviarPlacas(placas: string[]): Observable<any> {
    return this.http.post(`${this.apiUrl}verificar`, { placas }/* , {headers} */);
  }
}
