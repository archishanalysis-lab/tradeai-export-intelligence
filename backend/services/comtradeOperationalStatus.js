const status = {
    operational: null,
    lastChecked: null,
    lastStatus: "not_checked",
    lastErrorCategory: "",
};

const updateComtradeOperationalStatus = ({
    operational,
    lastStatus = "",
    lastErrorCategory = "",
} = {}) => {
    status.operational = operational;
    status.lastChecked = new Date().toISOString();
    status.lastStatus = lastStatus || (operational ? "ok" : "failed");
    status.lastErrorCategory = lastErrorCategory || "";
};

const getComtradeOperationalStatus = () => ({ ...status });

export { getComtradeOperationalStatus, updateComtradeOperationalStatus };
