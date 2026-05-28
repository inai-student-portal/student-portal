export type ResumeStatus = "none" | "pending" | "approved" | "rejected";

export interface ProfileState {
    clubs: string[];      // список названий клубов
    resumeStatus: ResumeStatus;
}

const STORAGE_KEY = "inai_profile_state";
export const PROFILE_EVENT = "inai_profile_update";

const defaultState: ProfileState = {
    clubs: [],
    resumeStatus: "none",
};

export const getProfileState = (): ProfileState => {
    if (typeof window === "undefined") return defaultState;
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : defaultState;
    } catch {
        return defaultState;
    }
};

const saveAndNotify = (state: ProfileState) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: state }));
};

export const joinClub = (clubName: string) => {
    const state = getProfileState();
    if (!state.clubs.includes(clubName)) {
        saveAndNotify({ ...state, clubs: [...state.clubs, clubName] });
    }
};

export const leaveClub = (clubName: string) => {
    const state = getProfileState();
    saveAndNotify({ ...state, clubs: state.clubs.filter(c => c !== clubName) });
};

export const setResumeStatus = (status: ResumeStatus) => {
    const state = getProfileState();
    saveAndNotify({ ...state, resumeStatus: status });
};