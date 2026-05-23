"use client";

import { useState } from "react";
import { Container, Title, Button, Text, Stack, Code } from "@mantine/core";

export default function DebugPage() {
  const [result, setResult] = useState<string>("");

  const testBackend = async () => {
    try {
      setResult("Testing backend connection...");

      // Test 1: Health check
      const health = await fetch("http://localhost:8000/health");
      const healthData = await health.json();
      setResult(prev => prev + `\n✅ Health: ${JSON.stringify(healthData)}`);

      // Test 2: Get clubs (no auth needed)
      const clubs = await fetch("http://localhost:8000/api/clubs");
      const clubsData = await clubs.json();
      setResult(prev => prev + `\n✅ Clubs: ${clubsData.length} clubs loaded`);

      // Test 3: Check cookie
      const cookies = document.cookie;
      setResult(prev => prev + `\n📝 Cookies: ${cookies || "No cookies"}`);

    } catch (error: any) {
      setResult(prev => prev + `\n❌ Error: ${error.message}`);
    }
  };

  return (
    <Container size="md" py={40}>
      <Title mb={20}>Backend Connection Debug</Title>
      <Stack gap="md">
        <Button onClick={testBackend}>Test Backend Connection</Button>
        {result && (
          <Code block style={{ whiteSpace: "pre-wrap" }}>
            {result}
          </Code>
        )}
      </Stack>
    </Container>
  );
}
