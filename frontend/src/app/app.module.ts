import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { adminInterceptor } from './services/admin.interceptor';

// Componentes de la página pública
import { InicioComponent } from './components/inicio/inicio.component';
import { HeaderComponent } from './components/header/header.component';
import { HeroComponent } from './components/hero/hero.component';
import { ServiciosComponent } from './components/servicios/servicios.component';
import { TrabajosComponent } from './components/trabajos/trabajos.component';
import { MantenimientoComponent } from './components/mantenimiento/mantenimiento.component';
import { UbicacionComponent } from './components/ubicacion/ubicacion.component';
import { FooterComponent } from './components/footer/footer.component';
import { ModalComponent } from './components/modal/modal.component';
import { CotizadorComponent } from './components/cotizador/cotizador.component';
import { DocumentoCotizacionComponent } from './components/documento-cotizacion/documento-cotizacion.component';

// Panel administrativo
import { AdminLoginComponent } from './components/admin/login/admin-login.component';
import { AdminPanelComponent } from './components/admin/panel/admin-panel.component';
import { AdminCotizacionesComponent } from './components/admin/cotizaciones/admin-cotizaciones.component';
import { AdminCatalogoComponent } from './components/admin/catalogo/admin-catalogo.component';

@NgModule({
  declarations: [
    AppComponent,
    InicioComponent,
    HeaderComponent,
    HeroComponent,
    ServiciosComponent,
    TrabajosComponent,
    MantenimientoComponent,
    UbicacionComponent,
    FooterComponent,
    ModalComponent,
    CotizadorComponent,
    DocumentoCotizacionComponent,
    AdminLoginComponent,
    AdminPanelComponent,
    AdminCotizacionesComponent,
    AdminCatalogoComponent
  ],
  imports: [
    BrowserModule,
    FormsModule,
    AppRoutingModule
  ],
  providers: [provideHttpClient(withInterceptors([adminInterceptor]))],
  bootstrap: [AppComponent]
})
export class AppModule {}
