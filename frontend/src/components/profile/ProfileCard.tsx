"use client";

import { Card, Text, Stack, Box } from "@mantine/core";
import { IconUser } from "@tabler/icons-react";

interface Props {
    name: string;
    role: string;
}

/**
 * Profile media is not persisted by the current student profile API.
 * Do not present a file-upload button that silently loses a user's photo
 * after reload; restore the control only with an approved backend endpoint.
 */
export const ProfileCard = ({ name, role }: Props) => {
    return (
        <Card shadow="sm" padding="xl" radius="md" withBorder
            style={{ textAlign: "center" }}>
            <Stack align="center" gap="sm">
                <Box aria-hidden="true" style={{
                    width: 100, height: 100, borderRadius: "50%",
                    backgroundColor: "#141A51", display: "flex",
                    alignItems: "center", justifyContent: "center",
                }}>
                    <IconUser size={52} color="white" stroke={1.5} />
                </Box>
                <div>
                    <Text fw={600} size="lg" style={{ color: "#1A1A1A" }}>{name}</Text>
                    <Text size="sm" c="dimmed">{role}</Text>
                </div>
            </Stack>
        </Card>
    );
};
