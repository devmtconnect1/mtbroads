const app = {
    state: {
        currentTab: 'text',
        isProcessing: false,
        filterType: 'all'
    },

    init: () => {
        console.log("Iniciando MTBroads...");
        app.loadDashboardAccounts();
        app.loadRegistrationAuth();
        app.loadCachedDashboard();
        app.renderGrid();
    },

    /* --- NAVEGAÇÃO SPA --- */
    navigate: (viewName) => {
        document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('nav li').forEach(el => el.classList.remove('active'));
        document.getElementById(`view-${viewName}`).classList.add('active');
        document.getElementById(`nav-${viewName}`).classList.add('active');
    },

    switchTab: (tabName) => {
        app.state.currentTab = tabName;
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`tab-${tabName}`).classList.add('active');
        app.renderGrid();
    },

    /* --- DASHBOARD LOGIC --- */

    getDashAccounts: () => {
        try { return JSON.parse(localStorage.getItem('mtbroads_dash_accounts') || '[]'); }
        catch (e) { return []; }
    },
    saveDashAccounts: (accounts) => localStorage.setItem('mtbroads_dash_accounts', JSON.stringify(accounts)),

    addDashboardAccount: async () => {
        const { value: formValues } = await Swal.fire({
            title: 'Adicionar Conta',
            html:
                '<input id="swal-dom" class="swal2-input" placeholder="Domínio">' +
                '<input id="swal-user" class="swal2-input" placeholder="Email">' +
                '<input id="swal-pass" type="password" class="swal2-input" placeholder="Senha">',
            focusConfirm: false,
            preConfirm: () => [
                document.getElementById('swal-dom').value,
                document.getElementById('swal-user').value,
                document.getElementById('swal-pass').value
            ]
        });

        if (formValues && formValues[0]) {
            const accounts = app.getDashAccounts();
            accounts.push({ domain: formValues[0], user: formValues[1], pass: formValues[2] });
            app.saveDashAccounts(accounts);
            app.renderDashAccountsList();
        }
    },

    removeDashAccount: (index) => {
        const accounts = app.getDashAccounts();
        accounts.splice(index, 1);
        app.saveDashAccounts(accounts);
        app.renderDashAccountsList();
    },

    renderDashAccountsList: () => {
        const list = document.getElementById('dashboard-accounts-list');
        if (!list) return;
        const accounts = app.getDashAccounts();
        list.innerHTML = '';
        if (accounts.length === 0) {
            list.innerHTML = '<div style="color:#999; text-align:center;">Nenhuma conta adicionada.</div>';
            return;
        }
        accounts.forEach((acc, index) => {
            const div = document.createElement('div');
            div.style.cssText = 'background:#f5f5f5; padding:10px; border-radius:4px; border:1px solid #ddd; display:flex; justify-content:space-between; align-items:center;';
            div.innerHTML = `
                <div><strong>${acc.domain}</strong><br><small style="color:#666;">${acc.user}</small></div>
                <button class="btn btn-danger" style="padding:5px 10px;" onclick="app.removeDashAccount(${index})"><i class="fa-solid fa-times"></i></button>
            `;
            list.appendChild(div);
        });
    },

    loadDashboardAccounts: () => app.renderDashAccountsList(),

    refreshDashboard: async () => {
        const accounts = app.getDashAccounts();
        const tbody = document.getElementById('dashboard-table-body');

        if (accounts.length === 0) return Swal.fire('Atenção', 'Adicione uma conta.', 'warning');

        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;"><i class="fa-solid fa-spinner fa-spin"></i> Analisando...</td></tr>';

        let allData = [];

        for (const acc of accounts) {
            try {
                const auth = await API.login(acc.domain, acc.user, acc.pass);
                if (!auth) {
                    allData.push({ type: 'error', domain: acc.domain, msg: 'Falha no Login' });
                    continue;
                }
                const projects = await API.getProjects(auth);
                if (projects.length === 0) {
                    allData.push({ type: 'empty', domain: acc.domain });
                } else {
                    projects.forEach(proj => {
                        allData.push({
                            type: 'data',
                            domain: acc.domain,
                            name: proj.name,
                            qtd: proj.availableCopys,
                            isActive: proj.statusBroadcast !== 'disabled'
                        });
                    });
                }
            } catch (e) {
                allData.push({ type: 'error', domain: acc.domain, msg: 'Erro Conexão' });
            }
        }

        const timestamp = new Date().toLocaleTimeString();
        localStorage.setItem('mtbroads_dash_data', JSON.stringify({ timestamp, items: allData }));
        app.renderDashboardTable(allData, timestamp);
    },

    loadCachedDashboard: () => {
        const cached = localStorage.getItem('mtbroads_dash_data');
        if (cached) {
            try {
                const data = JSON.parse(cached);
                if (data && data.items) app.renderDashboardTable(data.items, data.timestamp);
            } catch (e) { }
        }
    },

    renderDashboardTable: (dataItems, timestamp) => {
        const tbody = document.getElementById('dashboard-table-body');
        if (!tbody) return;
        let rowsHTML = '';

        dataItems.forEach(item => {
            if (item.type === 'error') {
                rowsHTML += `<tr><td>${item.domain}</td><td colspan="3" style="color:var(--red-alert); font-weight:bold;">${item.msg}</td></tr>`;
            } else if (item.type === 'empty') {
                rowsHTML += `<tr><td>${item.domain}</td><td colspan="3">Sem Projetos</td></tr>`;
            } else if (item.type === 'data') {
                let rowClass = '', statusBadge = '', filterCategory = 'normal';

                if (item.isActive) {
                    statusBadge = '<span class="badge bg-green">Ativo</span>';
                    if (item.qtd < 9) { rowClass = 'style="background-color:#ffcdd2"'; filterCategory = 'critical'; }
                    else if (item.qtd < 17) { rowClass = 'style="background-color:#ffe0b2"'; filterCategory = 'warning'; }
                } else {
                    statusBadge = '<span class="badge bg-orange">Pausado</span>';
                }

                rowsHTML += `<tr ${rowClass} class="dash-row" data-search="${item.domain.toLowerCase()} ${item.name.toLowerCase()}" data-category="${filterCategory}" data-active="${item.isActive}">
                    <td>${item.domain}</td><td>${item.name}</td><td><strong>${item.qtd}</strong></td><td>${statusBadge}</td></tr>`;
            }
        });

        tbody.innerHTML = rowsHTML || '<tr><td colspan="4" style="text-align:center">Sem dados.</td></tr>';
        if (timestamp) document.getElementById('last-update').innerText = 'Atualizado: ' + timestamp;
        app.applyFilters();
    },

    setFilterType: (type, btnElement) => {
        app.state.filterType = type;
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btnElement.classList.add('active');
        app.applyFilters();
    },

    applyFilters: () => {
        const searchInput = document.getElementById('dash-search');
        if (!searchInput) return;
        const searchTerm = searchInput.value.toLowerCase();
        const rows = document.querySelectorAll('.dash-row');
        const type = app.state.filterType;

        rows.forEach(row => {
            const textMatch = row.getAttribute('data-search').includes(searchTerm);
            const category = row.getAttribute('data-category');
            const isActive = row.getAttribute('data-active') === 'true';
            let typeMatch = true;

            if (type === 'warning') typeMatch = isActive && (category === 'warning' || category === 'critical');
            else if (type === 'critical') typeMatch = isActive && (category === 'critical');

            row.style.display = (textMatch && typeMatch) ? '' : 'none';
        });
    },

    /* --- CADASTRO LOGIC (GRID) --- */

    saveRegistrationAuth: () => {
        const data = {
            domain: document.getElementById('reg-domain').value,
            user: document.getElementById('reg-user').value,
            pass: document.getElementById('reg-pass').value,
            project: document.getElementById('reg-project').value,
        };
        localStorage.setItem('mtbroads_reg_auth', JSON.stringify(data));
        Swal.fire('Salvo', 'Dados salvos.', 'success');
    },

    loadRegistrationAuth: () => {
        const data = JSON.parse(localStorage.getItem('mtbroads_reg_auth'));
        if (data) {
            document.getElementById('reg-domain').value = data.domain || '';
            document.getElementById('reg-user').value = data.user || '';
            document.getElementById('reg-pass').value = data.pass || '';
            document.getElementById('reg-project').value = data.project || '';
        }
    },

    getRegAuth: () => ({
        domain: document.getElementById('reg-domain').value,
        user: document.getElementById('reg-user').value,
        pass: document.getElementById('reg-pass').value,
        project: document.getElementById('reg-project').value,
    }),

    // --- GRID SYSTEM (TEXTAREA) ---
    renderGrid: () => {
        const thead = document.querySelector('#input-grid thead');
        const tbody = document.getElementById('grid-body');
        if (!tbody) return;
        tbody.innerHTML = '';
        thead.innerHTML = '';

        let columns = app.state.currentTab === 'text'
            ? ['Texto da Mensagem', 'Título do Botão']
            : ['Texto', 'Subtítulo', 'Título do Botão', 'URL da Imagem'];

        let trHead = document.createElement('tr');
        trHead.innerHTML = '<th style="width:40px;">#</th>';
        columns.forEach(col => trHead.innerHTML += `<th>${col}</th>`);
        thead.appendChild(trHead);

        for (let i = 0; i < 30; i++) {
            let tr = document.createElement('tr');
            tr.innerHTML = `<td style="text-align:center; background:#f8f9fa; color:#999; font-size:11px;">${i + 1}</td>`;
            for (let j = 0; j < columns.length; j++) {
                let td = document.createElement('td');
                // Agora é TEXTAREA para quebrar linha
                let input = document.createElement('textarea');
                input.className = 'grid-input';
                input.dataset.row = i;
                input.dataset.col = j;
                input.addEventListener('paste', app.handleGridPaste);
                input.addEventListener('keydown', app.handleGridNav);
                td.appendChild(input);
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
        }
    },

    pasteFromClipboard: async () => {
        try {
            const text = await navigator.clipboard.readText();
            if (text) app.processPasteData(text, 0, 0);
        } catch (err) {
            Swal.fire('Erro', 'Use Ctrl+V dentro de uma célula.', 'error');
        }
    },

    handleGridPaste: (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('Text');
        const target = e.target;
        const startRow = parseInt(target.dataset.row) || 0;
        const startCol = parseInt(target.dataset.col) || 0;
        app.processPasteData(text, startRow, startCol);
    },

    processPasteData: (text, startRow, startCol) => {
        const rows = app.parseClipboardData(text);

        rows.forEach((cols, i) => {
            cols.forEach((value, j) => {
                const targetRow = startRow + i;
                const targetCol = startCol + j;
                const input = document.querySelector(`.grid-input[data-row="${targetRow}"][data-col="${targetCol}"]`);
                if (input) {
                    input.value = value.trim();
                    input.style.backgroundColor = '#e6fffa';
                    setTimeout(() => input.style.backgroundColor = '', 500);
                }
            });
        });
    },

    parseClipboardData: (str) => {
        const rows = [];
        let currentRow = [];
        let currentCell = '';
        let insideQuote = false;

        for (let i = 0; i < str.length; i++) {
            const char = str[i];
            const nextChar = str[i + 1];

            if (char === '"') {
                if (insideQuote && nextChar === '"') { currentCell += '"'; i++; }
                else { insideQuote = !insideQuote; }
            }
            else if (char === '\t' && !insideQuote) {
                currentRow.push(currentCell); currentCell = '';
            }
            else if ((char === '\n' || char === '\r') && !insideQuote) {
                currentRow.push(currentCell); rows.push(currentRow);
                currentRow = []; currentCell = '';
                if (char === '\r' && nextChar === '\n') i++;
            }
            else { currentCell += char; }
        }
        if (currentCell || currentRow.length > 0) { currentRow.push(currentCell); rows.push(currentRow); }
        return rows;
    },

    handleGridNav: (e) => {
        if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        const target = e.target;
        let r = parseInt(target.dataset.row), c = parseInt(target.dataset.col);
        if (e.key === 'ArrowUp') r--; if (e.key === 'ArrowDown') r++;
        if (e.key === 'ArrowLeft') c--; if (e.key === 'ArrowRight') c++;
        const next = document.querySelector(`.grid-input[data-row="${r}"][data-col="${c}"]`);
        if (next) {
            // Não prevenimos default se for enter/cima/baixo em textarea pra não bugar cursor, 
            // mas vamos focar se for célula vazia ou intenção de navegação
            // Se quiser navegação estrita, descomente e.preventDefault();
            // e.preventDefault(); 
            next.focus();
        }
    },

    clearGrid: () => document.querySelectorAll('.grid-input').forEach(i => i.value = ''),

    startBatchUpload: async () => {
        const config = app.getRegAuth();
        if (!config.domain || !config.project) return Swal.fire('Erro', 'Preencha conexão.', 'error');

        let dataToSend = [];
        const rows = document.querySelectorAll('#grid-body tr');
        rows.forEach(tr => {
            // Agora pegamos TEXTAREA
            const inputs = tr.querySelectorAll('textarea');
            if (inputs.length > 0 && inputs[0].value.trim() !== '') {
                let rowData = [];
                inputs.forEach(inp => rowData.push(inp.value.trim()));
                dataToSend.push(rowData);
            }
        });

        if (dataToSend.length === 0) return Swal.fire('Erro', 'Tabela vazia.', 'warning');

        const confirm = await Swal.fire({
            title: 'Confirmar',
            text: `Enviar ${dataToSend.length} copys para ${config.project}?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#0d47a1',
            confirmButtonText: 'Sim, Enviar'
        });

        if (!confirm.isConfirmed) return;

        Swal.fire({ title: 'Enviando...', didOpen: () => Swal.showLoading() });
        const auth = await API.login(config.domain, config.user, config.pass);
        if (!auth) return Swal.fire('Erro', 'Falha login.', 'error');

        const projects = await API.getProjects(auth);
        const targetProj = projects.find(p => p.name.toLowerCase() === config.project.toLowerCase());
        if (!targetProj) return Swal.fire('Erro', 'Projeto não encontrado.', 'error');

        let success = 0, errors = 0;
        for (let i = 0; i < dataToSend.length; i++) {
            Swal.update({ title: `Enviando ${i + 1}/${dataToSend.length}` });
            const row = dataToSend[i];
            let payload = {};
            if (app.state.currentTab === 'text') {
                payload = { projectId: targetProj.id, type: "button", text: row[0], buttonTitle: row[1] };
            } else {
                payload = { projectId: targetProj.id, type: "image", text: row[0], subtitle: row[1] || "", buttonTitle: row[2], imageUrl: row[3] || "" };
            }
            if (await API.createCopy(auth, payload)) success++; else errors++;
        }
        Swal.fire('Fim', `Sucesso: ${success}\nErros: ${errors}`, 'success');
        app.clearGrid();
    },

    // --- CORREÇÃO DO BUG DE DELETAR ---
    deleteActions: async (actionType) => {
        const config = app.getRegAuth();
        if (!config.domain) return Swal.fire('Erro', 'Preencha os dados de conexão.', 'error');

        let title, text, danger = false;
        if (actionType === 'used_local') { title = 'Apagar Usadas (Local)'; text = `Apagar copys já usadas do projeto ${config.project}?`; }
        if (actionType === 'all_local') { title = 'Apagar TODAS (Local)'; text = `Apagar TODAS as copys do projeto ${config.project}?`; danger = true; }
        if (actionType === 'used_global') { title = 'Apagar Usadas (GLOBAL)'; text = `Apagar copys usadas de TODOS os projetos da conta?`; danger = true; }
        if (actionType === 'all_global') { title = 'Apagar TUDO (GLOBAL)'; text = `Apagar TODAS as copys de TODOS os projetos? ISSO É PERIGOSO.`; danger = true; }

        const confirm = await Swal.fire({ title, text, icon: danger ? 'warning' : 'question', showCancelButton: true, confirmButtonColor: danger ? '#d33' : '#3085d6', confirmButtonText: 'Executar' });
        if (!confirm.isConfirmed) return;

        Swal.fire({ title: 'Processando...', didOpen: () => Swal.showLoading() });

        try {
            const auth = await API.login(config.domain, config.user, config.pass);
            if (!auth) throw new Error('Falha no Login.');

            let targetProjects = [];
            if (actionType.includes('local')) {
                const allProjs = await API.getProjects(auth);
                const proj = allProjs.find(p => p.name.toLowerCase() === config.project.toLowerCase());
                if (!proj) throw new Error(`Projeto ${config.project} não encontrado.`);
                targetProjects = [proj];
            } else {
                targetProjects = await API.getProjects(auth);
            }

            let totalDeleted = 0;
            let totalProcessed = 0;

            for (const proj of targetProjects) {
                const copys = await API.getCopys(auth, proj.id);
                // Filtra o que vai apagar
                const toDelete = copys.filter(c => {
                    if (actionType.includes('used') && c.isUsed !== 'yes') return false;
                    return true;
                });

                if (toDelete.length > 0) {
                    for (const c of toDelete) {
                        // Atualiza o loading para o usuário não achar que travou
                        totalProcessed++;
                        if (totalProcessed % 5 === 0) Swal.update({ title: `Apagando... (${totalDeleted} deletados)` });

                        const success = await API.deleteCopy(auth, c.id);
                        if (success) totalDeleted++;
                    }
                }
            }

            Swal.fire('Concluído', `Total de copys removidas: ${totalDeleted}`, 'success');

        } catch (error) {
            console.error(error);
            Swal.fire('Erro', error.message || 'Ocorreu um erro desconhecido.', 'error');
        }
    }
};

document.addEventListener('DOMContentLoaded', app.init);