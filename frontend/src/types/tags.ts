export interface Tag {
    tag_id: string
    nom: string
    couleur: string
}

export interface CreateTagPayload {
    nom: string
    couleur?: string
}

export interface TagAssignationPayload {
    tags_id: string[]
}