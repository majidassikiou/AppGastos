const iconos = ['fa-shopping-cart', 'fa-utensils', 'fa-cut', 'fa-car', 'fa-home', 'fa-gift', 'fa-plane', 'fa-tv', 'fa-mobile-alt', 'fa-wifi', 'fa-gas-pump', 'fa-heart', 'fa-dumbbell', 'fa-music', 'fa-dog', 'fa-cat', 'fa-hand-holding-usd', 'fa-ellipsis-h'];
const mesesEs = { '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril', '05': 'Mayo', '06': 'Junio', '07': 'Julio', '08': 'Agosto', '09': 'Septiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre' };
let categorias = [];
let mesFiltro = new Date().toISOString().slice(5, 7);
let anioFiltro = new Date().getFullYear().toString();
let currentCategoriaId = null;
let editingTransactionId = null;
let visibilidadCambios = {};

function cargarDatos() {
    const datosGuardados = localStorage.getItem('datos_gastos');
    if (datosGuardados) {
        categorias = JSON.parse(datosGuardados);
    } else {
        categorias = [];
    }
    categorias.forEach((cat, idx) => {
        if (cat.visible === undefined) cat.visible = true;
        if (cat.orden === undefined) cat.orden = idx + 1;
        if (!cat.transacciones) cat.transacciones = [];
    });
    categorias.sort((a, b) => (a.orden || 0) - (b.orden || 0));
}

function guardarDatos() {
    localStorage.setItem('datos_gastos', JSON.stringify(categorias));
}

document.addEventListener('DOMContentLoaded', function () {
    cargarDatos();
    initDateSelectors();
    generarIconos('iconSelector', 'iconInput');
    generarIconos('iconSelectorEditar', 'iconInputEditar');
    actualizarTituloResumen();
    renderInterfaz();
});

function initDateSelectors() {
    const selectMes = document.getElementById('filtroMes');
    const selectAnio = document.getElementById('filtroAnio');
    for (const [key, val] of Object.entries(mesesEs)) {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = val;
        if (key === mesFiltro) opt.selected = true;
        selectMes.appendChild(opt);
    }
    const currentYear = new Date().getFullYear();
    for (let y = currentYear - 1; y <= currentYear + 1; y++) {
        const opt = document.createElement('option');
        opt.value = y;
        opt.textContent = y;
        if (y.toString() === anioFiltro) opt.selected = true;
        selectAnio.appendChild(opt);
    }
}

function actualizarTituloResumen() {
    const nombreMes = mesesEs[mesFiltro];
    document.getElementById('resumenTitulo').textContent = `Resumen ${nombreMes} ${anioFiltro}`;
}

function aclararColor(color, porcentaje = 20) {
    color = color.replace('#', '');
    const num = parseInt(color, 16);
    const amt = Math.round(2.55 * porcentaje);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
}

function getTextColor(hexColor) {
    const r = parseInt(hexColor.substr(1, 2), 16);
    const g = parseInt(hexColor.substr(3, 2), 16);
    const b = parseInt(hexColor.substr(5, 2), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000' : '#fff';
}

function generarIconos(containerId, inputId) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    iconos.forEach(icono => {
        const iconOption = document.createElement('div');
        iconOption.className = 'icon-option';
        iconOption.setAttribute('data-icon', icono);
        iconOption.innerHTML = `<i class="fas ${icono}"></i>`;
        iconOption.onclick = function () {
            document.querySelectorAll(`#${containerId} .icon-option`).forEach(opt => { opt.classList.remove('selected') });
            this.classList.add('selected');
            document.getElementById(inputId).value = icono;
        };
        container.appendChild(iconOption);
    });
    if (container.children.length > 0 && !document.getElementById(inputId).value) {
        container.children[0].classList.add('selected');
        document.getElementById(inputId).value = iconos[0];
    }
}

function openModal(modalId) {
    document.getElementById(modalId).style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (modalId === 'modalCategoria') {
        setTimeout(() => {
            document.getElementById('titulo').value = '';
            document.getElementById('limite').value = '';
            document.querySelectorAll('#iconSelector .icon-option').forEach((icon, index) => { icon.classList.toggle('selected', index === 0) });
            document.getElementById('iconInput').value = 'fa-shopping-cart';
        }, 100);
    } else if (modalId === 'modalAjustes') {
        visibilidadCambios = {};
        cargarListaAjustesCategorias();
        switchAjustesTab('tabFiltros');
        document.getElementById('filtroMes').value = mesFiltro;
        document.getElementById('filtroAnio').value = anioFiltro;
    }
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
    document.body.style.overflow = 'auto';
    if (modalId === 'modalHistorial') resetGastoForm();
    else if (modalId === 'modalAjustes') visibilidadCambios = {};
    else if (modalId === 'modalCategoria' || modalId === 'modalEditarCategoria') {
        if (modalId === 'modalEditarCategoria') {
            document.getElementById('editarId').value = '';
        }
    }
}

function exportarDatos() {
    const dataStr = JSON.stringify(categorias, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gastos_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importarDatos() {
    document.getElementById('inputImportar').click();
}

function procesarImportacion(input) {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const json = JSON.parse(e.target.result);
            if (Array.isArray(json)) {
                categorias = json;
                guardarDatos();
                cargarDatos();
                renderInterfaz();
                closeModal('modalAjustes');
            }
        } catch (err) {
            console.error(err);
        }
        input.value = '';
    };
    reader.readAsText(file);
}

function crearCategoria(event) {
    event.preventDefault();
    const titulo = document.getElementById('titulo').value.trim();
    const limite = parseFloat(document.getElementById('limite').value);
    const icono = document.getElementById('iconInput').value;
    if (!titulo || isNaN(limite)) return;
    const maxId = categorias.reduce((max, c) => Math.max(max, c.id), 0);
    const maxOrden = categorias.reduce((max, c) => Math.max(max, c.orden), 0);
    const nuevaCategoria = {
        id: maxId + 1,
        titulo: titulo,
        icono: icono,
        limite: limite,
        gastado: 0,
        transacciones: [],
        color: '#ffffff',
        visible: true,
        orden: maxOrden + 1
    };
    categorias.push(nuevaCategoria);
    guardarDatos();
    closeModal('modalCategoria');
    renderInterfaz();
}

function abrirEditarCategoria(id, titulo, icono, limite) {
    id = parseInt(id);
    document.getElementById('editarId').value = id;
    document.getElementById('editarTitulo').value = titulo;
    document.getElementById('editarLimite').value = parseFloat(limite).toFixed(2);
    document.getElementById('iconInputEditar').value = icono;
    document.querySelectorAll('#iconSelectorEditar .icon-option').forEach(option => {
        const isSelected = option.getAttribute('data-icon') === icono;
        option.classList.toggle('selected', isSelected);
    });
    openModal('modalEditarCategoria');
}

function editarCategoria(event) {
    event.preventDefault();
    const id = parseInt(document.getElementById('editarId').value);
    const titulo = document.getElementById('editarTitulo').value.trim();
    const limite = parseFloat(document.getElementById('editarLimite').value);
    const icono = document.getElementById('iconInputEditar').value;
    const catIndex = categorias.findIndex(c => c.id === id);
    if (catIndex > -1) {
        categorias[catIndex].titulo = titulo;
        categorias[catIndex].limite = limite;
        categorias[catIndex].icono = icono;
        guardarDatos();
        closeModal('modalEditarCategoria');
        renderInterfaz();
    }
}

function eliminarCategoriaDesdeAjustes(id) {
    if (!confirm('¿Estás seguro de borrar esta categoría?')) return;
    categorias = categorias.filter(c => c.id !== parseInt(id));
    guardarDatos();
    cargarListaAjustesCategorias();
    renderInterfaz();
}

function verHistorial(categoriaId, categoriaNombre) {
    currentCategoriaId = parseInt(categoriaId);
    document.getElementById('historialTitulo').textContent = categoriaNombre;
    document.getElementById('historialCategoriaId').value = categoriaId;
    document.getElementById('historialFecha').value = new Date().toISOString().split('T')[0];
    cargarHistorial(categoriaId);
    openModal('modalHistorial');
}

function agregarGasto(event) {
    event.preventDefault();
    const catId = parseInt(document.getElementById('historialCategoriaId').value);
    const monto = parseFloat(document.getElementById('historialMonto').value);
    const fecha = document.getElementById('historialFecha').value;
    const nota = document.getElementById('historialNota').value;
    const gastoId = document.getElementById('historialGastoId').value;
    const categoria = categorias.find(c => c.id === catId);
    if (!categoria) return;
    if (gastoId) {
        const transaccion = categoria.transacciones.find(t => t.id === parseInt(gastoId));
        if (transaccion) {
            categoria.gastado += (monto - transaccion.monto);
            transaccion.monto = monto;
            transaccion.fecha = fecha;
            transaccion.nota = nota;
        }
    } else {
        const maxTransId = categoria.transacciones.reduce((max, t) => Math.max(max, t.id), 0);
        categoria.transacciones.push({
            id: maxTransId + 1,
            monto: monto,
            fecha: fecha,
            nota: nota
        });
        categoria.gastado += monto;
    }
    guardarDatos();
    if (editingTransactionId) resetGastoForm();
    else {
        document.getElementById('historialMonto').value = '';
        document.getElementById('historialNota').value = '';
    }
    cargarHistorial(catId);
    renderInterfaz();
}

function cargarHistorial(categoriaId) {
    const lista = document.getElementById('historialLista');
    const categoria = categorias.find(cat => cat.id === parseInt(categoriaId));
    if (!categoria || !categoria.transacciones || categoria.transacciones.length === 0) {
        lista.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary)">No hay transacciones registradas.</div>';
        return;
    }
    const transaccionesFiltradas = categoria.transacciones.filter(t => {
        const fecha = new Date(t.fecha);
        const tMes = (fecha.getMonth() + 1).toString().padStart(2, '0');
        const tAnio = fecha.getFullYear().toString();
        return tMes === mesFiltro && tAnio === anioFiltro;
    });
    if (transaccionesFiltradas.length === 0) {
        lista.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary)">No hay transacciones este mes.</div>';
        return;
    }
    transaccionesFiltradas.sort((a, b) => new Date(b.fecha) - new Date(a.fecha) || b.id - a.id);
    let html = '';
    transaccionesFiltradas.forEach(transaccion => {
        const fechaObj = new Date(transaccion.fecha);
        const fechaFmt = fechaObj.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        html += `<div class="transaction-item">
            <div class="transaction-info">
                <div class="transaction-date">${fechaFmt}</div>
                ${transaccion.nota ? `<div class="transaction-note">${transaccion.nota}</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:10px">
                <div class="transaction-amount">${parseFloat(transaccion.monto).toFixed(2).replace('.', ',')}€</div>
                <div class="transaction-actions">
                    <button class="transaction-btn edit" onclick="prepararEdicionGasto('${categoriaId}','${transaccion.id}')" title="Editar gasto"><i class="fas fa-edit"></i></button>
                    <button class="transaction-btn" onclick="eliminarGasto('${categoriaId}','${transaccion.id}')" title="Eliminar gasto"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        </div>`;
    });
    lista.innerHTML = html;
}

function prepararEdicionGasto(catId, transId) {
    catId = parseInt(catId);
    transId = parseInt(transId);
    const cat = categorias.find(c => c.id === catId);
    const trans = cat.transacciones.find(t => t.id === transId);
    if (trans) {
        editingTransactionId = transId;
        document.getElementById('historialGastoId').value = transId;
        document.getElementById('historialMonto').value = trans.monto;
        document.getElementById('historialFecha').value = trans.fecha;
        document.getElementById('historialNota').value = trans.nota;
        document.getElementById('historialSubmitBtn').innerHTML = '<i class="fas fa-save"></i> Guardar cambios';
    }
}

function eliminarGasto(catId, transId) {
    if (!confirm("¿Eliminar este gasto?")) return;
    catId = parseInt(catId);
    transId = parseInt(transId);
    const cat = categorias.find(c => c.id === catId);
    if (cat) {
        const idx = cat.transacciones.findIndex(t => t.id === transId);
        if (idx > -1) {
            cat.gastado -= cat.transacciones[idx].monto;
            cat.transacciones.splice(idx, 1);
            guardarDatos();
            cargarHistorial(catId);
            renderInterfaz();
        }
    }
}

function resetGastoForm() {
    editingTransactionId = null;
    document.getElementById('historialGastoId').value = '';
    document.getElementById('historialMonto').value = '';
    document.getElementById('historialFecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('historialNota').value = '';
    document.getElementById('historialSubmitBtn').innerHTML = '<i class="fas fa-check"></i> Registrar gasto';
}

function renderInterfaz() {
    const container = document.getElementById('categoriasContainer');
    const categoriasVisibles = categorias.filter(c => c.visible !== false);
    let totalGastadoMes = 0;
    let totalLimiteMes = 0;
    categoriasVisibles.forEach(cat => {
        const limite = parseFloat(cat.limite);
        totalLimiteMes += limite;
        let gastadoCatMes = 0;
        cat.transacciones.forEach(t => {
            const d = new Date(t.fecha);
            const m = (d.getMonth() + 1).toString().padStart(2, '0');
            const y = d.getFullYear().toString();
            if (m === mesFiltro && y === anioFiltro) {
                gastadoCatMes += parseFloat(t.monto);
            }
        });
        totalGastadoMes += gastadoCatMes;
    });
    const porcentajeTotal = totalLimiteMes > 0 ? (totalGastadoMes / totalLimiteMes) * 100 : 0;
    document.getElementById('totalGastado').textContent = totalGastadoMes.toFixed(2).replace('.', ',') + '€';
    document.getElementById('totalLimite').textContent = `de ${totalLimiteMes.toFixed(2).replace('.', ',')}€ límite`;
    document.getElementById('porcentajeTotal').textContent = porcentajeTotal.toFixed(1) + '%';
    document.getElementById('porcentajeTotal').style.color = porcentajeTotal > 90 ? '#ef4444' : (porcentajeTotal > 70 ? '#f59e0b' : '#10b981');
    if (categorias.length === 0) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-plus-circle"></i><h3>No hay categorías creadas</h3><p>Comienza creando tu primera categoría usando el botón "Nueva categoría".</p></div>`;
        return;
    }
    if (categoriasVisibles.length === 0) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-eye-slash"></i><h3>No hay categorías visibles</h3><p>Todas las categorías están ocultas. Usa el botón "Ajustes" para mostrar algunas.</p></div>`;
        return;
    }
    categoriasVisibles.sort((a, b) => (a.orden || 0) - (b.orden || 0));
    let html = '';
    categoriasVisibles.forEach(cat => {
        let gastadoMes = 0;
        let numTrans = 0;
        cat.transacciones.forEach(t => {
            const d = new Date(t.fecha);
            const m = (d.getMonth() + 1).toString().padStart(2, '0');
            const y = d.getFullYear().toString();
            if (m === mesFiltro && y === anioFiltro) {
                gastadoMes += parseFloat(t.monto);
                numTrans++;
            }
        });
        const limite = parseFloat(cat.limite);
        const porcentaje = limite > 0 ? (gastadoMes / limite) * 100 : 0;
        const anchoBarra = Math.min(porcentaje, 100);
        const colorBase = '#ffffff';
        const colorClaro = aclararColor(colorBase, 20);
        const textColor = getTextColor(colorBase);
        html += `<div class="card" onclick="verHistorial('${cat.id}','${cat.titulo.replace(/'/g, "\\'")}')">
            <div class="card-header">
                <div class="card-title">
                    <div class="card-icon" style="background-color:${colorBase};color:${textColor}"><i class="fas ${cat.icono}"></i></div>
                    <span>${cat.titulo}</span>
                </div>
                <div class="card-actions">
                    <button class="action-btn" onclick="event.stopPropagation();abrirEditarCategoria('${cat.id}','${cat.titulo.replace(/'/g, "\\'")}','${cat.icono}','${cat.limite}')" title="Editar"><i class="fas fa-edit"></i></button>
                </div>
            </div>
            <div class="card-stats">
                <span><i class="fas fa-receipt"></i> ${numTrans} transacción${numTrans !== 1 ? 'es' : ''}</span>
                <span><i class="fas fa-tag"></i> Límite: ${limite.toFixed(2).replace('.', ',')}€</span>
            </div>
            <div class="progress-container">
                <div class="progress-bar" style="width:${anchoBarra}%;background:linear-gradient(90deg,${colorBase} 0%,${colorClaro} 100%)"></div>
            </div>
            <div class="card-footer">
                <div class="card-amount" style="color:${colorBase}">${gastadoMes.toFixed(2).replace('.', ',')}€</div>
                <div class="card-limit">
                    <span class="percentage" style="color:${colorBase}">${porcentaje.toFixed(1)}%</span> de ${limite.toFixed(2).replace('.', ',')}€
                </div>
            </div>
        </div>`;
    });
    container.innerHTML = html;
}

function switchAjustesTab(tabId) {
    document.querySelectorAll('#modalAjustes .tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('#modalAjustes .tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    const buttons = document.querySelectorAll('#modalAjustes .tab-btn');
    const saveFiltroBtn = document.getElementById('guardarFiltrosBtn');
    const saveAjustesBtn = document.getElementById('guardarAjustesBtn');
    const dummyBtn = document.getElementById('dummyBtn');
    saveFiltroBtn.style.display = 'none';
    saveAjustesBtn.style.display = 'none';
    dummyBtn.style.display = 'none';
    if (tabId === 'tabFiltros') {
        buttons[0].classList.add('active');
        saveFiltroBtn.style.display = 'flex';
    } else if (tabId === 'tabCategorias') {
        buttons[1].classList.add('active');
        saveAjustesBtn.style.display = 'flex';
    } else {
        buttons[2].classList.add('active');
        dummyBtn.style.display = 'block';
    }
}

function guardarFiltros() {
    mesFiltro = document.getElementById('filtroMes').value;
    anioFiltro = document.getElementById('filtroAnio').value;
    actualizarTituloResumen();
    renderInterfaz();
    closeModal('modalAjustes');
}

function cargarListaAjustesCategorias() {
    const container = document.getElementById('contenedorCategoriasAjustes');
    let catsOrdenadas = [...categorias].sort((a, b) => (a.orden || 0) - (b.orden || 0));
    if (catsOrdenadas.length === 0) {
        container.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary)">No hay categorías.</div>';
        return;
    }
    let html = '';
    catsOrdenadas.forEach((cat, index) => {
        const textColor = getTextColor('#ffffff');
        const isVisible = visibilidadCambios.hasOwnProperty(cat.id) ? visibilidadCambios[cat.id] : (cat.visible !== false);
        const isFirst = index === 0;
        const isLast = index === catsOrdenadas.length - 1;
        html += `<div class="categoria-ajuste-item" data-id="${cat.id}">
            <div class="categoria-ajuste-info">
                <div class="categoria-ajuste-icon" style="background-color:#ffffff;color:${textColor}"><i class="fas ${cat.icono}"></i></div>
                <div class="categoria-ajuste-details">
                    <div class="categoria-ajuste-nombre">${cat.titulo}</div>
                    <div class="categoria-ajuste-limit">Límite: ${parseFloat(cat.limite).toFixed(2).replace('.', ',')}€</div>
                </div>
            </div>
            <div class="categoria-ajuste-actions">
                <label class="toggle-switch">
                    <input type="checkbox" ${isVisible ? 'checked' : ''} onchange="toggleVisibilidadCategoria(${cat.id},this.checked)">
                    <span class="toggle-slider"></span>
                </label>
                <div class="orden-btns">
                    <button class="orden-btn move-up" onclick="event.stopPropagation(); moverCategoria(${cat.id}, 'up')" ${isFirst ? 'disabled' : ''}><i class="fas fa-caret-up"></i></button>
                    <button class="orden-btn move-down" onclick="event.stopPropagation(); moverCategoria(${cat.id}, 'down')" ${isLast ? 'disabled' : ''}><i class="fas fa-caret-down"></i></button>
                </div>
                <button class="delete-btn" onclick="eliminarCategoriaDesdeAjustes(${cat.id})"><i class="fas fa-trash"></i></button>
            </div>
        </div>`;
    });
    container.innerHTML = html;
}

function toggleVisibilidadCategoria(id, checked) {
    visibilidadCambios[id] = checked;
}

function moverCategoria(id, direction) {
    const container = document.getElementById('contenedorCategoriasAjustes');
    const item = container.querySelector(`.categoria-ajuste-item[data-id="${id}"]`);
    if (!item) return;
    if (direction === 'up' && item.previousElementSibling) {
        container.insertBefore(item, item.previousElementSibling);
    } else if (direction === 'down' && item.nextElementSibling) {
        container.insertBefore(item.nextElementSibling, item);
    }
    const items = container.querySelectorAll('.categoria-ajuste-item');
    items.forEach((el, idx) => {
        el.querySelector('.move-up').disabled = idx === 0;
        el.querySelector('.move-down').disabled = idx === items.length - 1;
    });
}

function guardarAjustes() {
    for (const [id, visible] of Object.entries(visibilidadCambios)) {
        const cat = categorias.find(c => c.id === parseInt(id));
        if (cat) cat.visible = visible;
    }
    const items = document.querySelectorAll('#contenedorCategoriasAjustes .categoria-ajuste-item');
    items.forEach((item, index) => {
        const id = parseInt(item.getAttribute('data-id'));
        const cat = categorias.find(c => c.id === id);
        if (cat) cat.orden = index + 1;
    });
    guardarDatos();
    renderInterfaz();
    closeModal('modalAjustes');
}