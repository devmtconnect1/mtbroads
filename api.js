// COLE AQUI A URL QUE VOCÊ GEROU NO PASSO 2
const PROXY_URL = "https://script.google.com/macros/s/AKfycbyBzRUTL421EqjbiOZvy5m8cQ5RYhEDBZugkM6SDk0D7mpUPb8P4945Knzys3VOygs/exec";

const API = {
    getBaseUrl: (domain) => {
        let cleanDomain = domain.trim().replace(/^https?:\/\//, "").replace("api.", "").replace(/\/$/, "");
        return `https://api.${cleanDomain}`;
    },

    requestViaProxy: async (targetUrl, method, token = null, bodyData = null) => {
        const proxyPayload = { url: targetUrl, method: method, headers: {}, payload: bodyData };
        if (token) proxyPayload.headers['Authorization'] = `Bearer ${token}`;

        try {
            const response = await fetch(PROXY_URL, { method: 'POST', body: JSON.stringify(proxyPayload) });
            const jsonResponse = await response.json();

            // Sucesso (2xx)
            if (jsonResponse.status >= 200 && jsonResponse.status < 300) {
                try { return JSON.parse(jsonResponse.body); } catch (e) { return jsonResponse.body; }
            } else {
                console.error("Erro Proxy:", jsonResponse);
                return null;
            }
        } catch (error) {
            console.error("Erro Fetch:", error);
            return null;
        }
    },

    login: async (domain, email, password) => {
        const baseUrl = API.getBaseUrl(domain);
        const result = await API.requestViaProxy(`${baseUrl}/api/v1/auth/login`, 'POST', null, { email, password });
        if (result && result.data && result.data.token) {
            return { token: result.data.token, userId: result.data.id, baseUrl: baseUrl };
        }
        return null;
    },

    getProjects: async (authData) => {
        const result = await API.requestViaProxy(`${authData.baseUrl}/api/v1/projects`, 'GET', authData.token);
        return result && result.data ? result.data : [];
    },

    getCopys: async (authData, projectId) => {
        const result = await API.requestViaProxy(`${authData.baseUrl}/api/v1/broadcasts-copys-project/${projectId}`, 'GET', authData.token);
        return result && result.data ? result.data : [];
    },

    deleteCopy: async (authData, copyId) => {
        // DELETE geralmente retorna 200 ou 204.
        // O Proxy retorna o body. Se for 204, o body é vazio. requestViaProxy trata isso.
        // Se requestViaProxy retornar null, é erro. Se retornar algo (mesmo string vazia), é sucesso.
        const result = await API.requestViaProxy(`${authData.baseUrl}/api/v1/broadcasts-copys-project/${copyId}`, 'DELETE', authData.token);
        return result !== null;
    },

    createCopy: async (authData, payload) => {
        const result = await API.requestViaProxy(`${authData.baseUrl}/api/v1/broadcasts-copys-project`, 'POST', authData.token, payload);
        return result !== null;
    }
};