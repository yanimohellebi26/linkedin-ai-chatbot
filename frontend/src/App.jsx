import { useState } from 'react';
import { Button, Card, Container } from 'react-bootstrap';
import './App.css';

function App() {
  const [count, setCount] = useState(0);

  return (
    <Container className="text-center mt-5">
      <Card className="p-4 shadow">
        <Card.Body>
          <Card.Title>🚀 Chatbot IA LinkedIn</Card.Title>
          <Card.Text>
            Clique sur le bouton ci-dessous pour tester l'état (state React) :
          </Card.Text>
          <Button variant="primary" onClick={() => setCount(count + 1)}>
            Compteur : {count}
          </Button>
        </Card.Body>
      </Card>
    </Container>
  );
}

export default App;
